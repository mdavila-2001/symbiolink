import { DOCUMENT, isPlatformBrowser, isPlatformServer } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  makeStateKey,
  OnInit,
  PLATFORM_ID,
  RESPONSE_INIT,
  signal,
  TransferState,
} from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  BioLinkNode,
  PublicProfileReadModel,
  asSocialGroup,
  UserProfileSummary,
} from '../../../../core/models/bio-link.model';
import { isRfc9457ProblemError } from '../../../../core/models/problem-details.model';
import {
  EMPTY_REAL_PROFILE_BASE,
  type PublicProfileApiResponse,
  toPublicProfileReadModel,
} from '../../../../core/models/profile-api.model';
import {
  DEFAULT_PUBLIC_USERNAME,
  publicProfileUrl,
} from '../../../../core/models/public-site.model';
import { ThemeTemplate } from '../../../../core/models/theme-template.model';
import { ViewState } from '../../../../core/models/view-state.model';
import { AnalyticsBeaconService } from '../../../../core/services/analytics-beacon.service';
import { ProfileApiClient } from '../../../../core/services/profile-api.client';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import {
  EmptyStateCardComponent,
  ProblemDetailsBannerComponent,
  QuotaUpgradeModalComponent,
  SkeletonLoaderComponent,
} from '../../../../shared/components/view-states';
import { CompositeBlockRendererComponent } from '../../components/composite-block-renderer/composite-block-renderer.component';
import { PublicProfileHeaderComponent } from '../../components/public-profile-header/public-profile-header.component';
import { SuspendedProfileNoticeComponent } from '../../components/suspended-profile-notice/suspended-profile-notice.component';
import { buildProfileJsonLd, JSON_LD_SCRIPT_ID } from './profile-json-ld.model';

const HTTP_NOT_FOUND = 404;
const HTTP_GONE = 410;

interface PublicProfileTransferPayload {
  readonly kind: 'FOUND' | 'NOT_FOUND';
  readonly data?: PublicProfileApiResponse;
}

function transferKeyFor(username: string) {
  return makeStateKey<PublicProfileTransferPayload>(`symbiolink.public-profile.${username.toLowerCase()}`);
}

function unavailableModel(username: string): PublicProfileReadModel {
  return {
    profile: {
      ...EMPTY_REAL_PROFILE_BASE,
      username,
      displayName: username,
      status: 'SUSPENDED',
    },
    nodes: [],
  };
}

function httpStatusOf(error: unknown): number | undefined {
  if (isRfc9457ProblemError(error)) {
    return error.problem.status;
  }
  if (typeof error === 'object' && error !== null && 'status' in error) {
    const raw = (error as { status: unknown }).status;
    return typeof raw === 'number' ? raw : undefined;
  }
  return undefined;
}

@Component({
  selector: 'app-public-profile-page-container',
  standalone: true,
  imports: [
    RouterLink,
    PublicProfileHeaderComponent,
    CompositeBlockRendererComponent,
    SuspendedProfileNoticeComponent,
    SkeletonLoaderComponent,
    EmptyStateCardComponent,
    QuotaUpgradeModalComponent,
    ProblemDetailsBannerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './public-profile-page-container.component.html',
  styleUrl: './public-profile-page-container.component.css',
})
export class PublicProfilePageContainerComponent implements OnInit {
  protected readonly facade = inject(WorkspaceFacadeService);
  private readonly profileApi = inject(ProfileApiClient);
  private readonly themeEngine = inject(ThemeEngineService);
  private readonly analyticsBeacon = inject(AnalyticsBeaconService);
  private readonly route = inject(ActivatedRoute);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);
  private readonly document = inject(DOCUMENT);
  private readonly transferState = inject(TransferState);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly responseInit = inject(RESPONSE_INIT, { optional: true });

  readonly state = signal<ViewState>('LOADING');
  private readonly requestedUsername = signal<string>(DEFAULT_PUBLIC_USERNAME);
  protected readonly profileModel = signal<PublicProfileReadModel>(
    unavailableModel(DEFAULT_PUBLIC_USERNAME),
  );

  protected readonly visibleNodes = computed<readonly BioLinkNode[]>(() =>
    this.profileModel().nodes.filter((item) => item.isActive),
  );

  protected readonly activeTheme = computed<ThemeTemplate>(() =>
    this.themeEngine.findById(this.profileModel().profile.activeTemplateId),
  );

  protected readonly themeVariables = computed<Readonly<Record<string, string>>>(() =>
    this.themeEngine.toCssVariablesMap(this.activeTheme().tokens),
  );

  ngOnInit(): void {
    const username = (this.route.snapshot.paramMap.get('username') ?? '').trim();
    const target = username || DEFAULT_PUBLIC_USERNAME;
    this.requestedUsername.set(target);
    this.loadPublicProfile(target);
  }

  protected restorePublicView(): void {
    this.loadPublicProfile(this.requestedUsername());
  }

  private loadPublicProfile(username: string): void {
    const key = transferKeyFor(username);
    if (this.transferState.hasKey(key)) {
      const cached = this.transferState.get(key, { kind: 'NOT_FOUND' });
      if (isPlatformBrowser(this.platformId)) {
        this.transferState.remove(key);
      }
      this.applyTransferPayload(username, cached);
      return;
    }
    this.state.set('LOADING');
    this.profileApi.getPublicProfile(username).subscribe({
      next: (dto) => this.handleLoaded(username, dto),
      error: (error: unknown) => this.handleLoadError(username, error),
    });
  }

  private applyTransferPayload(username: string, payload: PublicProfileTransferPayload): void {
    if (payload.kind === 'FOUND' && payload.data) {
      this.applyFoundProfile(payload.data);
      return;
    }
    this.applyNotFoundProfile(username, HTTP_NOT_FOUND);
  }

  private handleLoaded(username: string, dto: PublicProfileApiResponse): void {
    if (isPlatformServer(this.platformId)) {
      this.transferState.set(transferKeyFor(username), { kind: 'FOUND', data: dto });
    }
    this.applyFoundProfile(dto);
  }

  private applyFoundProfile(dto: PublicProfileApiResponse): void {
    const model = toPublicProfileReadModel(dto);
    if (!this.themeEngine.hasTemplate(model.profile.activeTemplateId)) {
      void this.themeEngine.ensureTemplateLoaded(model.profile.activeTemplateId);
    }
    this.profileModel.set(model);
    this.state.set('LOADED');
    const sameAsUrls = model.nodes
      .map((node) => asSocialGroup(node))
      .filter((group) => group !== undefined)
      .flatMap((group) => group.channels.map((channel) => channel.redirectSlug));
    this.configureSeoMetadata(model.profile, sameAsUrls);
    this.emitVisitBeaconIfActive(model.profile);
  }

  private handleLoadError(username: string, error: unknown): void {
    const status = httpStatusOf(error);
    if (status === HTTP_NOT_FOUND || status === HTTP_GONE) {
      if (isPlatformServer(this.platformId)) {
        this.transferState.set(transferKeyFor(username), { kind: 'NOT_FOUND' });
      }
      this.applyNotFoundProfile(username, status);
      return;
    }
    this.facade.recordProblem(error);
    this.state.set('ERROR');
  }

  private applyNotFoundProfile(username: string, status: number): void {
    if (this.responseInit) {
      this.responseInit.status = status;
    }
    const missing = unavailableModel(username);
    this.profileModel.set(missing);
    this.state.set('LOADED');
    this.configureSeoMetadata(missing.profile);
  }

  private configureSeoMetadata(
    profile: UserProfileSummary,
    socialUrls: readonly string[] = [],
  ): void {
    if (profile.status === 'SUSPENDED') {
      this.titleService.setTitle('Perfil no disponible · SymbioLink');
      this.metaService.updateTag({ name: 'robots', content: 'noindex, nofollow' });
      return;
    }
    this.titleService.setTitle(`${profile.displayName} (@${profile.username}) · SymbioLink`);
    this.metaService.updateTag({ name: 'robots', content: 'index, follow' });
    this.applyOpenGraphTags(profile);
    this.injectSchemaOrgJsonLd(profile, socialUrls);
  }

  private applyOpenGraphTags(profile: UserProfileSummary): void {
    this.metaService.updateTag({
      property: 'og:title',
      content: `${profile.displayName} · ${profile.roleTitle}`,
    });
    this.metaService.updateTag({ property: 'og:description', content: profile.bio });
    this.metaService.updateTag({ property: 'og:image', content: profile.avatarUrl });
    this.metaService.updateTag({ property: 'og:url', content: publicProfileUrl(profile.username) });
    this.metaService.updateTag({ property: 'og:type', content: 'profile' });
    this.metaService.updateTag({ property: 'og:site_name', content: 'SymbioLink' });
    this.metaService.updateTag({ name: 'twitter:card', content: 'summary_large_image' });
  }

  private emitVisitBeaconIfActive(profile: UserProfileSummary): void {
    if (profile.status === 'SUSPENDED' || !isPlatformBrowser(this.platformId)) {
      return;
    }
    this.analyticsBeacon.sendVisitBeacon({
      profileId: profile.id,
      username: profile.username,
      referrer: this.document.referrer || undefined,
    });
  }

  private injectSchemaOrgJsonLd(
    profile: UserProfileSummary,
    socialUrls: readonly string[] = [],
  ): void {
    this.document.getElementById(JSON_LD_SCRIPT_ID)?.remove();
    const script = this.document.createElement('script');
    script.id = JSON_LD_SCRIPT_ID;
    script.type = 'application/ld+json';
    script.text = buildProfileJsonLd(profile, socialUrls);
    this.document.head.appendChild(script);
  }
}
