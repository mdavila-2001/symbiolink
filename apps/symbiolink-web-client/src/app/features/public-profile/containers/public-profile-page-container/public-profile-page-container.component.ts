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
import { catchError, map, of, switchMap } from 'rxjs';
import {
  BioLinkNode,
  PublicProfileReadModel,
  type SocialChannelItem,
  asSocialGroup,
  UserProfileSummary,
} from '../../../../core/models/bio-link.model';
import { mergeCustomTokensOverBase } from '../../../../core/models/custom-template-api.model';
import { isRfc9457ProblemError } from '../../../../core/models/problem-details.model';
import {
  EMPTY_REAL_PROFILE_BASE,
  resolveTemplateId,
  toPublicProfileReadModel,
  type PublicProfileApiResponse,
} from '../../../../core/models/profile-api.model';
import {
  DEFAULT_PUBLIC_USERNAME,
  publicProfileUrl,
} from '../../../../core/models/public-site.model';
import type { TemplateViewDto } from '../../../../core/models/template-api.model';
import { ThemeTemplate } from '../../../../core/models/theme-template.model';
import { ViewState } from '../../../../core/models/view-state.model';
import { AnalyticsBeaconService } from '../../../../core/services/analytics-beacon.service';
import { ProfileApiClient } from '../../../../core/services/profile-api.client';
import { TemplateApiClient } from '../../../../core/services/template-api.client';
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
const SHARE_FEEDBACK_TIMEOUT_MS = 2500;

type UnavailableKind = 'NONE' | 'NOT_FOUND' | 'SUSPENDED';

interface PublicProfileTransferPayload {
  readonly kind: 'FOUND' | 'NOT_FOUND' | 'SUSPENDED';
  readonly data?: PublicProfileApiResponse;
  readonly template?: TemplateViewDto;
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
  private readonly templateApi = inject(TemplateApiClient);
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
  readonly unavailableKind = signal<UnavailableKind>('NONE');
  protected readonly copiedShareUrl = signal<boolean>(false);
  private readonly requestedUsername = signal<string>(DEFAULT_PUBLIC_USERNAME);
  protected readonly profileModel = signal<PublicProfileReadModel>(
    unavailableModel(DEFAULT_PUBLIC_USERNAME),
  );

  protected readonly visibleNodes = computed<readonly BioLinkNode[]>(() =>
    this.profileModel().nodes.filter((item) => item.isActive),
  );

  protected readonly heroSocialChannels = computed<readonly SocialChannelItem[]>(() =>
    this.visibleNodes()
      .map((node) => asSocialGroup(node))
      .filter((group) => group !== undefined)
      .flatMap((group) => group.channels),
  );

  protected readonly contentNodes = computed<readonly BioLinkNode[]>(() =>
    this.visibleNodes().filter((node) => node.kind !== 'SOCIAL_GROUP'),
  );

  protected readonly firstLinkId = computed<string | null>(
    () => this.contentNodes().find((node) => node.kind === 'LINK')?.id ?? null,
  );

  protected readonly activeTheme = computed<ThemeTemplate>(() =>
    this.themeEngine.findById(this.profileModel().profile.activeTemplateId),
  );

  protected readonly themeVariables = computed<Readonly<Record<string, string>>>(() => {
    const baseTokens = this.activeTheme().tokens;
    const customTokens = this.profileModel().profile.customTokens;
    // The API accepts partial token sets: merge over the base theme (as the dashboard does) so a missing
    // group never throws while rendering the public page, and fall back to the base if the result is invalid.
    const merged = customTokens ? mergeCustomTokensOverBase(baseTokens, customTokens) : baseTokens;
    const tokens = this.themeEngine.isValidJsonSchemaTokens(merged) ? merged : baseTokens;
    return this.themeEngine.toCssVariablesMap(tokens);
  });

  ngOnInit(): void {
    const username = (this.route.snapshot.paramMap.get('username') ?? '').trim();
    const target = username || DEFAULT_PUBLIC_USERNAME;
    this.requestedUsername.set(target);
    this.loadPublicProfile(target);
  }

  protected restorePublicView(): void {
    this.loadPublicProfile(this.requestedUsername());
  }

  protected async shareProfile(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    const profile = this.profileModel().profile;
    const url = this.document.location?.href || publicProfileUrl(profile.username);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share({ title: profile.displayName, url }).catch(() => undefined);
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
    this.copiedShareUrl.set(true);
    setTimeout(() => this.copiedShareUrl.set(false), SHARE_FEEDBACK_TIMEOUT_MS);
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
    this.profileApi
      .getPublicProfile(username)
      .pipe(switchMap((dto) => this.resolveServerTemplateIfNeeded(dto)))
      .subscribe({
        next: ({ dto, template }) => this.handleLoaded(username, dto, template),
        error: (error: unknown) => this.handleLoadError(username, error),
      });
  }

  private resolveServerTemplateIfNeeded(dto: PublicProfileApiResponse) {
    const themeId = resolveTemplateId(dto.themeId);
    if (!isPlatformServer(this.platformId) || this.themeEngine.hasTemplate(themeId)) {
      return of({ dto, template: undefined as TemplateViewDto | undefined });
    }
    return this.templateApi.getTemplateByCode(themeId).pipe(
      map((template) => ({ dto, template: template as TemplateViewDto | undefined })),
      catchError(() => of({ dto, template: undefined as TemplateViewDto | undefined })),
    );
  }

  private applyTransferPayload(username: string, payload: PublicProfileTransferPayload): void {
    if (payload.kind === 'FOUND' && payload.data) {
      if (payload.template) {
        this.themeEngine.registerRemoteTemplate(payload.template);
      }
      this.applyFoundProfile(payload.data);
      return;
    }
    const status = payload.kind === 'SUSPENDED' ? HTTP_GONE : HTTP_NOT_FOUND;
    const kind: UnavailableKind = payload.kind === 'SUSPENDED' ? 'SUSPENDED' : 'NOT_FOUND';
    this.applyUnavailableProfile(username, status, kind);
  }

  private handleLoaded(
    username: string,
    dto: PublicProfileApiResponse,
    template?: TemplateViewDto,
  ): void {
    if (template) {
      this.themeEngine.registerRemoteTemplate(template);
    }
    if (isPlatformServer(this.platformId)) {
      this.transferState.set(transferKeyFor(username), {
        kind: 'FOUND',
        data: dto,
        ...(template ? { template } : {}),
      });
    }
    this.applyFoundProfile(dto);
  }

  private applyFoundProfile(dto: PublicProfileApiResponse): void {
    const model = toPublicProfileReadModel(dto);
    if (!this.themeEngine.hasTemplate(model.profile.activeTemplateId)) {
      void this.themeEngine.ensureTemplateLoaded(model.profile.activeTemplateId);
    }
    this.unavailableKind.set('NONE');
    this.profileModel.set(model);
    this.state.set('LOADED');
    const sameAsUrls = model.nodes
      .map((node) => asSocialGroup(node))
      .filter((group) => group !== undefined)
      .flatMap((group) => group.channels.map((channel) => channel.handleLabel));
    this.configureSeoMetadata(model.profile, sameAsUrls, 'NONE');
    this.emitVisitBeaconIfActive(model.profile);
  }

  private handleLoadError(username: string, error: unknown): void {
    const status = httpStatusOf(error);
    if (status === HTTP_NOT_FOUND || status === HTTP_GONE) {
      const kind: UnavailableKind = status === HTTP_GONE ? 'SUSPENDED' : 'NOT_FOUND';
      if (isPlatformServer(this.platformId)) {
        this.transferState.set(transferKeyFor(username), { kind });
      }
      this.applyUnavailableProfile(username, status, kind);
      return;
    }
    this.facade.recordProblem(error);
    this.state.set('ERROR');
  }

  private applyUnavailableProfile(
    username: string,
    status: number,
    kind: UnavailableKind,
  ): void {
    if (this.responseInit) {
      this.responseInit.status = status;
    }
    const missing = unavailableModel(username);
    this.unavailableKind.set(kind);
    this.profileModel.set(missing);
    this.state.set('LOADED');
    this.configureSeoMetadata(missing.profile, [], kind);
  }

  private configureSeoMetadata(
    profile: UserProfileSummary,
    socialUrls: readonly string[] = [],
    unavailable: UnavailableKind = 'NONE',
  ): void {
    if (unavailable !== 'NONE' || profile.status === 'SUSPENDED') {
      const unavailableTitle =
        unavailable === 'NOT_FOUND'
          ? 'Perfil no encontrado · SymbioLink'
          : 'Perfil no disponible · SymbioLink';
      this.titleService.setTitle(unavailableTitle);
      this.metaService.updateTag({ name: 'robots', content: 'noindex, nofollow' });
      return;
    }
    this.titleService.setTitle(`${profile.displayName} (@${profile.username}) · SymbioLink`);
    this.metaService.updateTag({ name: 'robots', content: 'index, follow' });
    this.applyOpenGraphTags(profile);
    this.injectSchemaOrgJsonLd(profile, socialUrls);
  }

  private applyOpenGraphTags(profile: UserProfileSummary): void {
    const ogTitle =
      profile.roleTitle.trim().length > 0
        ? `${profile.displayName} · ${profile.roleTitle}`
        : profile.displayName;
    this.metaService.updateTag({ property: 'og:title', content: ogTitle });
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
