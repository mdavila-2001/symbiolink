import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  BioLinkNode,
  PublicProfileReadModel,
  UserProfileSummary,
} from '../../../../core/models/bio-link.model';
import {
  DEFAULT_PUBLIC_USERNAME,
  publicProfileUrl,
} from '../../../../core/models/public-site.model';
import { ThemeTemplate } from '../../../../core/models/theme-template.model';
import { ViewState } from '../../../../core/models/view-state.model';
import { AnalyticsBeaconService } from '../../../../core/services/analytics-beacon.service';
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
  private readonly themeEngine = inject(ThemeEngineService);
  private readonly analyticsBeacon = inject(AnalyticsBeaconService);
  private readonly route = inject(ActivatedRoute);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);
  private readonly document = inject(DOCUMENT);

  readonly state = signal<ViewState>('LOADED');
  private readonly requestedUsername = signal<string>(DEFAULT_PUBLIC_USERNAME);

  protected readonly profileModel = computed<PublicProfileReadModel>(() =>
    this.facade.resolvePublicProfileByUsername(this.requestedUsername()),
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
    this.requestedUsername.set(username || DEFAULT_PUBLIC_USERNAME);
    const profile = this.profileModel().profile;
    this.configureSeoMetadata(profile);
    this.emitVisitBeaconIfActive(profile);
  }

  protected restorePublicView(): void {
    this.facade.restoreDefaultNodes();
    this.state.set('LOADED');
  }

  private configureSeoMetadata(profile: UserProfileSummary): void {
    if (profile.status === 'SUSPENDED') {
      this.titleService.setTitle('Perfil no disponible · SymbioLink');
      this.metaService.updateTag({ name: 'robots', content: 'noindex, nofollow' });
      return;
    }
    this.titleService.setTitle(`${profile.displayName} (@${profile.username}) · SymbioLink`);
    this.metaService.updateTag({ name: 'robots', content: 'index, follow' });
    this.applyOpenGraphTags(profile);
    this.injectSchemaOrgJsonLd(profile);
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
    if (profile.status === 'SUSPENDED') {
      return;
    }
    this.analyticsBeacon.sendVisitBeacon({
      profileId: profile.id,
      username: profile.username,
      referrer: this.document.referrer || undefined,
    });
  }

  private injectSchemaOrgJsonLd(profile: UserProfileSummary): void {
    this.document.getElementById(JSON_LD_SCRIPT_ID)?.remove();
    const script = this.document.createElement('script');
    script.id = JSON_LD_SCRIPT_ID;
    script.type = 'application/ld+json';
    script.text = buildProfileJsonLd(profile);
    this.document.head.appendChild(script);
  }
}
