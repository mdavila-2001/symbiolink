import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { CreateLinkCommand } from '../../../core/models/bio-link.model';
import { StudioSectionTab } from '../../../core/models/studio.model';
import { TemplateCategoryFilter, ThemeTemplate } from '../../../core/models/theme-template.model';
import { ThemeEngineService } from '../../../core/services/theme-engine.service';
import { WorkspaceFacadeService } from '../../../core/services/workspace-facade.service';
import {
  EmptyStateCardComponent,
  ProblemDetailsBannerComponent,
  QuotaUpgradeModalComponent,
  SkeletonLoaderComponent,
} from '../../../shared/components/view-states';
import { LinkCreateFormComponent } from '../../link-editor/components/link-create-form/link-create-form.component';
import { LinkItemCardComponent } from '../../link-editor/components/link-item-card/link-item-card.component';
import { LiveDevicePreviewComponent } from '../../live-preview/components/live-device-preview/live-device-preview.component';
import { TemplateSelectorComponent } from '../../themes/components/template-selector/template-selector.component';
import { DashboardNavbarComponent } from '../components/dashboard-navbar/dashboard-navbar.component';

@Component({
  selector: 'app-dashboard-home-container',
  standalone: true,
  imports: [
    DashboardNavbarComponent,
    LinkCreateFormComponent,
    LinkItemCardComponent,
    LiveDevicePreviewComponent,
    TemplateSelectorComponent,
    SkeletonLoaderComponent,
    EmptyStateCardComponent,
    QuotaUpgradeModalComponent,
    ProblemDetailsBannerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="sl-studio-shell">
      <app-dashboard-navbar
        [profiles]="facade.profiles()"
        [activeProfile]="facade.activeProfile()"
        [quota]="facade.quota()"
        [activeTab]="activeTab()"
        [currentViewState]="state()"
        [catalogSize]="catalogSize()"
        (tabSelected)="activeTab.set($event)"
        (profileSelected)="facade.activeProfileId.set($event)"
        (createProfileRequested)="facade.requestSecondProfileCreation()"
        (viewStateSelected)="facade.viewState.set($event)"
      />

      <main class="sl-studio-main">
        <header class="sl-studio-header">
          <div>
            <h1 class="sl-studio-title">
              Estudio de presencia digital · {{ facade.activeProfile().displayName }}
            </h1>
            <p class="sl-studio-subtitle">
              Gestiona tu árbol de enlaces, temas validados por esquema y derechos de suscripción.
            </p>
          </div>
          <span class="sl-chip sl-chip-accent">
            Suscripción: Plan {{ facade.quota().planCode }} ({{ facade.quota().monthlyPriceLabel }})
          </span>
        </header>

        <section class="sl-kpi-strip" aria-label="Resumen operativo de la cuenta">
          <article class="sl-kpi-tile">
            <p class="sl-kpi-label">Perfiles en cuenta</p>
            <p class="sl-kpi-value">{{ facade.quota().usedProfiles }} / {{ facade.quota().maxProfiles }}</p>
            <p class="sl-kpi-caption">Bloqueo pesimista activo</p>
          </article>
          <article class="sl-kpi-tile">
            <p class="sl-kpi-label">Enlaces activos</p>
            <p class="sl-kpi-value">{{ facade.quota().usedActiveLinks }} / {{ facade.quota().maxActiveLinks }}</p>
            <p class="sl-kpi-caption">Redirecciones temporales 302</p>
          </article>
          <article class="sl-kpi-tile">
            <p class="sl-kpi-label">Visitas acumuladas</p>
            <p class="sl-kpi-value">{{ facade.activeProfile().totalViews }}</p>
            <p class="sl-kpi-caption">Lectura precalculada O(1)</p>
          </article>
          <article class="sl-kpi-tile">
            <p class="sl-kpi-label">Clics verificados</p>
            <p class="sl-kpi-value">{{ facade.activeProfile().totalClicks }}</p>
            <p class="sl-kpi-caption">Tema: {{ facade.activeTheme().name }}</p>
          </article>
        </section>

        @switch (state()) {
          @case ('LOADING') {
            <app-skeleton-loader [rows]="4" title="Sincronizando nodos y catálogo de temas" />
          }
          @case ('EMPTY') {
            <app-empty-state-card
              title="Tu árbol de enlaces no tiene nodos publicados"
              description="Restaura los recursos de ejemplo o agrega tu primer enlace verificado para publicarlo en tu fachada SSR."
              actionLabel="Restaurar árbol de enlaces inicial"
              (actionTriggered)="facade.restoreDefaultNodes()"
            />
          }
          @case ('QUOTA_LOCKED_403') {
            <app-quota-upgrade-modal
              [quotaContext]="facade.quotaLockContext()"
              (upgradeRequested)="facade.upgradeToProPlan()"
              (dismissed)="facade.viewState.set('LOADED')"
            />
          }
          @case ('ERROR') {
            <app-problem-details-banner
              [problem]="facade.lastProblemDetails()"
              (retryRequested)="facade.viewState.set('LOADED')"
            />
          }
          @case ('LOADED') {
            <div class="sl-studio-grid">
              <div>
                <app-link-create-form
                  [remainingLinksQuota]="remainingLinksQuota()"
                  (linkCreated)="handleCreateLink($event)"
                />

                <section class="sl-panel" style="margin-top: 20px;">
                  <div class="sl-panel-header">
                    <div>
                      <h2 class="sl-panel-title">Nodos ordenados en el perfil activo</h2>
                      <p class="sl-panel-description">
                        Comandos explícitos de ordenamiento y visibilidad conectados al espejo móvil.
                      </p>
                    </div>
                    <span class="sl-chip sl-chip-neutral sl-tabular">
                      {{ facade.nodes().length }} nodos en árbol
                    </span>
                  </div>

                  <div style="display: flex; flex-direction: column; gap: 10px;">
                    @for (node of facade.nodes(); track node.id; let idx = $index; let count = $count) {
                      <app-link-item-card
                        [node]="node"
                        [isFirst]="idx === 0"
                        [isLast]="idx === count - 1"
                        (moveUpRequested)="facade.moveNodeUp($event)"
                        (moveDownRequested)="facade.moveNodeDown($event)"
                        (activationRequested)="facade.activateNode($event)"
                        (deactivationRequested)="facade.deactivateNode($event)"
                        (deleteRequested)="facade.removeNode($event)"
                      />
                    }
                  </div>
                </section>

                <div style="margin-top: 20px;">
                  <app-template-selector
                    [templates]="filteredTemplates()"
                    [activeTemplateId]="facade.activeProfile().activeTemplateId"
                    [activeCategory]="categoryFilter()"
                    [currentPlan]="facade.quota().planCode"
                    (categorySelected)="categoryFilter.set($event)"
                    (templateSelected)="handleSelectTemplate($event)"
                  />
                </div>
              </div>

              <app-live-device-preview
                [profile]="facade.activeProfile()"
                [nodes]="facade.nodes()"
                [theme]="facade.activeTheme()"
                [themeVariables]="themeVariables()"
              />
            </div>
          }
        }
      </main>
    </div>
  `,
})
export class DashboardHomeContainerComponent implements OnInit {
  readonly facade = inject(WorkspaceFacadeService);
  private readonly themeEngine = inject(ThemeEngineService);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);

  readonly state = this.facade.viewState;
  readonly activeTab = signal<StudioSectionTab>('LINKS');
  readonly categoryFilter = signal<TemplateCategoryFilter>('ALL');

  readonly themeVariables = computed<Readonly<Record<string, string>>>(() =>
    this.themeEngine.toCssVariablesMap(this.facade.activeTheme().tokens),
  );

  readonly catalogSize = computed<number>(() => this.themeEngine.catalog().length);

  readonly filteredTemplates = computed<readonly ThemeTemplate[]>(() =>
    this.themeEngine.filterByCategory(this.categoryFilter()),
  );

  readonly remainingLinksQuota = computed<number>(() =>
    Math.max(0, this.facade.quota().maxActiveLinks - this.facade.quota().usedActiveLinks),
  );

  ngOnInit(): void {
    this.titleService.setTitle('SymbioLink Studio · Panel del Creador');
    this.metaService.updateTag({ name: 'robots', content: 'noindex, nofollow' });
  }

  handleCreateLink(command: CreateLinkCommand): void {
    this.facade.addLinkNode(command);
  }

  handleSelectTemplate(template: ThemeTemplate): void {
    this.facade.selectTemplate(template);
  }
}
