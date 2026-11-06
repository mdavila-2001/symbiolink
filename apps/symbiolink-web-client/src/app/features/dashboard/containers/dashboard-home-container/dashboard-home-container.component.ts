import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { CreateLinkCommand } from '../../../../core/models/bio-link.model';
import { StudioSectionTab } from '../../../../core/models/studio.model';
import { TemplateCategoryFilter, ThemeTemplate } from '../../../../core/models/theme-template.model';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ChipComponent } from '../../../../shared/components/atoms/chip/chip.component';
import { PageHeaderComponent } from '../../../../shared/components/molecules/page-header/page-header.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import {
  EmptyStateCardComponent,
  ProblemDetailsBannerComponent,
  QuotaUpgradeModalComponent,
  SkeletonLoaderComponent,
} from '../../../../shared/components/view-states';
import { LinkCreateFormComponent } from '../../../link-editor/components/link-create-form/link-create-form.component';
import { LinkItemCardComponent } from '../../../link-editor/components/link-item-card/link-item-card.component';
import { LiveDevicePreviewComponent } from '../../../live-preview/components/live-device-preview/live-device-preview.component';
import { TemplateSelectorComponent } from '../../../themes/components/template-selector/template-selector.component';
import { DashboardNavbarComponent } from '../../components/dashboard-navbar/dashboard-navbar.component';

@Component({
  selector: 'app-dashboard-home-container',
  standalone: true,
  imports: [
    BadgeComponent,
    ChipComponent,
    DashboardNavbarComponent,
    EmptyStateCardComponent,
    LinkCreateFormComponent,
    LinkItemCardComponent,
    LiveDevicePreviewComponent,
    PageHeaderComponent,
    PanelComponent,
    ProblemDetailsBannerComponent,
    QuotaUpgradeModalComponent,
    SkeletonLoaderComponent,
    TemplateSelectorComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard-home-container.component.html',
  styleUrl: './dashboard-home-container.component.css',
})
export class DashboardHomeContainerComponent implements OnInit {
  protected readonly facade = inject(WorkspaceFacadeService);
  private readonly themeEngine = inject(ThemeEngineService);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);

  protected readonly state = this.facade.viewState;
  protected readonly activeTab = signal<StudioSectionTab>('LINKS');
  protected readonly categoryFilter = signal<TemplateCategoryFilter>('ALL');

  protected readonly pageTitle = computed(
    () => `Estudio de presencia digital · ${this.facade.activeProfile().displayName}`,
  );
  protected readonly planLabel = computed(
    () => `Suscripción: Plan ${this.facade.quota().planCode} (${this.facade.quota().monthlyPriceLabel})`,
  );
  protected readonly nodesCountLabel = computed(() => `${this.facade.nodes().length} nodos en árbol`);
  protected readonly catalogSize = computed(() => this.themeEngine.catalog().length);

  protected readonly filteredTemplates = computed<readonly ThemeTemplate[]>(() =>
    this.themeEngine.filterByCategory(this.categoryFilter()),
  );

  protected readonly remainingLinksQuota = computed<number>(() =>
    Math.max(0, this.facade.quota().maxActiveLinks - this.facade.quota().usedActiveLinks),
  );

  ngOnInit(): void {
    this.titleService.setTitle('SymbioLink Studio · Panel del Creador');
    this.metaService.updateTag({ name: 'robots', content: 'noindex, nofollow' });
  }

  protected handleCreateLink(command: CreateLinkCommand): void {
    this.facade.addLinkNode(command);
  }

  protected handleSelectTemplate(template: ThemeTemplate): void {
    this.facade.selectTemplate(template);
  }

  protected showLoadedState(): void {
    this.facade.viewState.set('LOADED');
  }
}
