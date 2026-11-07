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
  LinkId,
  PublicProfileReadModel,
  UserProfileSummary,
} from '../../../core/models/bio-link.model';
import { TemplateId, ThemeTemplate } from '../../../core/models/theme-template.model';
import { ViewState } from '../../../core/models/view-state.model';
import { ThemeEngineService } from '../../../core/services/theme-engine.service';
import { WorkspaceFacadeService } from '../../../core/services/workspace-facade.service';
import { EmptyStateCardComponent } from '../../../shared/components/view-states/empty-state-card.component';
import { ProblemDetailsBannerComponent } from '../../../shared/components/view-states/problem-details-banner.component';
import { QuotaUpgradeModalComponent } from '../../../shared/components/view-states/quota-upgrade-modal.component';
import { SkeletonLoaderComponent } from '../../../shared/components/view-states/skeleton-loader.component';
import { CompositeBlockRendererComponent } from '../components/composite-block-renderer.component';
import { PublicProfileHeaderComponent } from '../components/public-profile-header.component';
import { SuspendedProfileNoticeComponent } from '../components/suspended-profile-notice.component';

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
  template: `
    <main
      class="sl-public-stage"
      [attr.data-theme-id]="selectedThemeId()"
      [style]="themeVariablesStyle()"
    >
      <div class="sl-public-column">
        @switch (state()) {
          @case ('LOADING') {
            <app-skeleton-loader [rows]="4" ariaLabel="Renderizando fachada pública SSR" />
          }
          @case ('EMPTY') {
            <app-empty-state-card
              title="Este perfil aún no tiene enlaces publicados"
              description="La autora está configurando sus recursos verificados en el estudio."
              actionLabel="Restaurar enlaces verificados"
              (actionTriggered)="restorePublicView()"
            />
          }
          @case ('QUOTA_LOCKED_403') {
            <app-quota-upgrade-modal
              [quotaContext]="facade.quotaLockContext()"
              (upgradeRequested)="facade.upgradeToProPlan()"
              (dismissed)="state.set('LOADED')"
            />
          }
          @case ('ERROR') {
            <app-problem-details-banner
              [problem]="facade.lastProblemDetails()"
              (retryRequested)="state.set('LOADED')"
            />
          }
          @case ('LOADED') {
            @if (profileModel().profile.status === 'SUSPENDED') {
              <app-suspended-profile-notice [username]="profileModel().profile.username" />
            } @else {
              <app-public-profile-header
                [profile]="profileModel().profile"
                [availableThemes]="themeEngine.catalog()"
                [activeThemeId]="selectedThemeId()"
                (themeChangeRequested)="applyLiveTheme($event)"
              />

              <div class="sl-public-links-list" style="margin-top: 40px;">
                @for (node of visibleNodes(); track node.id) {
                  <app-composite-block-renderer
                    [node]="node"
                    (linkActivated)="recordTelemetryRedirect($event)"
                  />
                }
              </div>

              @if (lastRedirectFeedback(); as feedbackText) {
                <p
                  role="status"
                  style="
                    margin-top: 24px;
                    padding: 12px 16px;
                    border-radius: var(--theme-card-radius);
                    background-color: var(--theme-card-bg);
                    color: var(--theme-card-ink);
                    font-size: 0.9375rem;
                  "
                >
                  {{ feedbackText }}
                </p>
              }
            }
          }
        }

        <footer class="sl-public-footer">
          <span>{{ profileModel().profile.displayName }} · Presencia verificada en SymbioLink</span>
          <a
            routerLink="/auth"
            style="color: var(--theme-ink); font-weight: 600; text-decoration: underline;"
          >
            Reclamar mi perfil
          </a>
        </footer>
      </div>
    </main>
  `,
})
export class PublicProfilePageContainerComponent implements OnInit {
  readonly facade = inject(WorkspaceFacadeService);
  readonly themeEngine = inject(ThemeEngineService);
  private readonly route = inject(ActivatedRoute);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);
  private readonly document = inject(DOCUMENT);

  readonly state = signal<ViewState>('LOADED');
  readonly requestedUsername = signal<string>('valeria.arch');
  readonly selectedThemeId = signal<TemplateId>('minimal');
  readonly lastRedirectFeedback = signal<string | undefined>(undefined);

  readonly profileModel = computed<PublicProfileReadModel>(() =>
    this.facade.resolvePublicProfileByUsername(this.requestedUsername()),
  );

  readonly visibleNodes = computed<readonly BioLinkNode[]>(() =>
    this.profileModel().nodes.filter((item) => item.isActive),
  );

  readonly activeTheme = computed<ThemeTemplate>(() =>
    this.themeEngine.findById(this.selectedThemeId()),
  );

  readonly themeVariablesStyle = computed<Readonly<Record<string, string>>>(() =>
    this.themeEngine.toCssVariablesMap(this.activeTheme().tokens),
  );

  ngOnInit(): void {
    const paramUsername = this.route.snapshot.paramMap.get('username');
    const resolvedUsername = paramUsername !== null && paramUsername.trim() !== ''
      ? paramUsername.trim()
      : 'valeria.arch';
    this.requestedUsername.set(resolvedUsername);
    const currentProfile = this.profileModel().profile;
    this.selectedThemeId.set(currentProfile.activeTemplateId);
    this.configureSeoMetadata(currentProfile);
  }

  applyLiveTheme(templateId: TemplateId): void {
    this.selectedThemeId.set(templateId);
  }

  recordTelemetryRedirect(linkId: LinkId): void {
    this.lastRedirectFeedback.set(
      `Redirección temporal HTTP 302 verificada hacia el nodo ${linkId}. Evento de clic registrado.`,
    );
  }

  restorePublicView(): void {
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
    this.metaService.updateTag({ property: 'og:title', content: `${profile.displayName} · ${profile.roleTitle}` });
    this.metaService.updateTag({ property: 'og:description', content: profile.bio });
    this.metaService.updateTag({ property: 'og:image', content: profile.avatarUrl });
    this.metaService.updateTag({ property: 'og:url', content: `https://symbiolink.io/${profile.username}` });
    this.injectSchemaOrgJsonLd(profile);
  }

  private injectSchemaOrgJsonLd(profile: UserProfileSummary): void {
    const existing = this.document.getElementById('symbiolink-jsonld');
    if (existing !== null) {
      existing.remove();
    }
    const script = this.document.createElement('script');
    script.id = 'symbiolink-jsonld';
    script.type = 'application/ld+json';
    script.text = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      mainEntity: {
        '@type': 'Person',
        name: profile.displayName,
        alternateName: profile.username,
        description: profile.bio,
        image: profile.avatarUrl,
      },
    });
    this.document.head.appendChild(script);
  }
}
