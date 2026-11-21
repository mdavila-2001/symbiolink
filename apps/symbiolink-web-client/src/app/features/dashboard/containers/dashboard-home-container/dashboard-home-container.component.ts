import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, Router } from '@angular/router';
import { LinkId, ScheduleLinkCommand, UpdateLinkCommand } from '../../../../core/models/bio-link.model';
import { StudioSectionTab } from '../../../../core/models/studio.model';
import {
  TemplateCategoryFilter,
  ThemeTemplate,
} from '../../../../core/models/theme-template.model';
import { isRfc9457ProblemError } from '../../../../core/models/problem-details.model';
import { AuthStateService } from '../../../../core/services/auth-state.service';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { ChangeablePlan, WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { SwitchComponent } from '../../../../shared/components/atoms/switch/switch.component';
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
import { ContentBlocksEditorComponent } from '../../../profiles/components/content-blocks-editor/content-blocks-editor.component';
import {
  CreateProfileModalComponent,
  type CreateProfileSubmitEvent,
} from '../../../profiles/components/create-profile-modal/create-profile-modal.component';
import { ProfileDetailsFormComponent } from '../../../profiles/components/profile-details-form/profile-details-form.component';
import { SocialLinksEditorComponent } from '../../../profiles/components/social-links-editor/social-links-editor.component';
import { BrandingControlCardComponent } from '../../../themes/components/branding-control-card/branding-control-card.component';
import { TemplateSelectorComponent } from '../../../themes/components/template-selector/template-selector.component';
import { DashboardNavbarComponent } from '../../components/dashboard-navbar/dashboard-navbar.component';
import { PlanQuotaSummaryCardComponent } from '../../components/plan-quota-summary-card/plan-quota-summary-card.component';
import { SubscriptionAlertBannerComponent } from '../../components/subscription-alert-banner/subscription-alert-banner.component';
import { SubscriptionLifecycleModalComponent } from '../../components/subscription-lifecycle-modal/subscription-lifecycle-modal.component';

@Component({
  selector: 'app-dashboard-home-container',
  standalone: true,
  imports: [
    DashboardNavbarComponent,
    PlanQuotaSummaryCardComponent,
    SubscriptionAlertBannerComponent,
    SubscriptionLifecycleModalComponent,
    PageHeaderComponent,
    PanelComponent,
    BadgeComponent,
    ButtonComponent,
    SwitchComponent,
    LinkCreateFormComponent,
    LinkItemCardComponent,
    LiveDevicePreviewComponent,
    ContentBlocksEditorComponent,
    CreateProfileModalComponent,
    ProfileDetailsFormComponent,
    SocialLinksEditorComponent,
    BrandingControlCardComponent,
    TemplateSelectorComponent,
    SkeletonLoaderComponent,
    EmptyStateCardComponent,
    QuotaUpgradeModalComponent,
    ProblemDetailsBannerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard-home-container.component.html',
  styleUrl: './dashboard-home-container.component.css',
})
export class DashboardHomeContainerComponent implements OnInit {
  protected readonly facade = inject(WorkspaceFacadeService);
  private readonly auth = inject(AuthStateService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly themeEngine = inject(ThemeEngineService);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);

  protected readonly state = this.facade.viewState;
  protected readonly isAdmin = computed<boolean>(() => this.auth.userRole() === 'ROLE_ADMIN');
  protected readonly activeTab = signal<StudioSectionTab>('LINKS');
  protected readonly categoryFilter = signal<TemplateCategoryFilter>('ALL');
  protected readonly draggedNodeId = signal<LinkId | undefined>(undefined);
  protected readonly isLifecycleModalOpen = signal<boolean>(false);
  protected readonly isCreateProfileModalOpen = signal<boolean>(false);
  protected readonly createProfileError = signal<string | null>(null);

  protected readonly pageTitle = computed(
    () => `Estudio de presencia digital · ${this.facade.activeProfile().displayName}`,
  );

  protected readonly planLabel = computed(
    () => `Plan ${this.facade.quota().planCode} · ${this.facade.quota().monthlyPriceLabel}`,
  );

  protected readonly catalogSize = computed<number>(() => this.themeEngine.catalog().length);

  protected readonly themeVariables = computed<Readonly<Record<string, string>>>(() =>
    this.themeEngine.toCssVariablesMap(this.facade.activeTheme().tokens),
  );

  protected readonly filteredTemplates = computed<readonly ThemeTemplate[]>(() =>
    this.themeEngine.filterByCategory(this.categoryFilter()),
  );

  protected readonly remainingLinksQuota = computed<number>(() =>
    Math.max(0, this.facade.quota().maxActiveLinks - this.facade.quota().usedActiveLinks),
  );

  ngOnInit(): void {
    this.titleService.setTitle('SymbioLink Studio · Panel del Creador');
    this.metaService.updateTag({ name: 'robots', content: 'noindex, nofollow' });
    this.applyRequestedTabFromQuery();
    const returnedPaymentId = this.route?.snapshot.queryParamMap.get('payment_id')?.trim();
    const action = returnedPaymentId
      ? () => this.facade.reconcileAfterCheckoutReturn(returnedPaymentId)
      : () => this.facade.syncAccountPlan();
    void this.guarded(action);
  }

  private applyRequestedTabFromQuery(): void {
    const requested = this.route?.snapshot.queryParamMap.get('tab');
    if (requested === 'LINKS' || requested === 'BLOCKS' || requested === 'THEMES' || requested === 'PROFILE') {
      this.selectStudioTab(requested);
    }
  }

  protected selectStudioTab(tab: StudioSectionTab): void {
    this.activeTab.set(tab);
    if (tab === 'THEMES') {
      void this.themeEngine.syncCatalog();
    } else if (tab === 'PROFILE') {
      void this.facade.loadSocialLinks(this.facade.activeProfileId());
    } else if (tab === 'BLOCKS') {
      void this.facade.loadBlocks(this.facade.activeProfileId());
    }
  }

  protected openCreateProfileFlow(): void {
    if (this.facade.requestSecondProfileCreation()) {
      this.createProfileError.set(null);
      this.isCreateProfileModalOpen.set(true);
    }
  }

  protected closeCreateProfileModal(): void {
    this.isCreateProfileModalOpen.set(false);
    this.createProfileError.set(null);
  }

  protected async handleCreateProfileSubmit(event: CreateProfileSubmitEvent): Promise<void> {
    this.createProfileError.set(null);
    try {
      await this.facade.createAdditionalProfile(event.displayName, event.username);
      this.isCreateProfileModalOpen.set(false);
    } catch (error) {
      if (isRfc9457ProblemError(error) && error.problem.status === 403) {
        this.isCreateProfileModalOpen.set(false);
        this.facade.recordProblem(error);
        return;
      }
      const message = isRfc9457ProblemError(error)
        ? error.problem.detail
        : 'No se pudo crear el perfil. Verifica los datos e inténtalo de nuevo.';
      this.createProfileError.set(message);
    }
  }

  protected changePlan(target: ChangeablePlan): Promise<void> {
    return this.guarded(() => this.facade.changePlan(target));
  }

  protected renewSubscription(): Promise<void> {
    return this.guarded(() => this.facade.renewCurrentPlan());
  }

  protected handleUpdateLink(command: UpdateLinkCommand): void {
    this.facade.updateLinkNode(command);
  }

  protected handleScheduleLink(command: ScheduleLinkCommand): void {
    this.facade.scheduleLinkNode(command);
  }

  protected async handleLogout(): Promise<void> {
    await this.guarded(() => this.facade.signOut());
    await this.router.navigateByUrl('/auth');
  }

  protected handleDragStart(nodeId: LinkId): void {
    this.draggedNodeId.set(nodeId);
  }

  protected handleDropOn(targetNodeId: LinkId): void {
    const sourceId = this.draggedNodeId();
    if (sourceId !== undefined) {
      this.facade.reorderNodes(sourceId, targetNodeId);
    }
    this.draggedNodeId.set(undefined);
  }

  protected handleDragEnd(): void {
    this.draggedNodeId.set(undefined);
  }

  protected openLifecycleModal(): void {
    this.isLifecycleModalOpen.set(true);
    void this.guarded(() => this.facade.ensureLatestPaidPaymentLoaded());
  }

  protected closeLifecycleModal(): void {
    this.isLifecycleModalOpen.set(false);
  }

  protected handleCancelSubscription(): void {
    void this.guardedLifecycleAction(() => this.facade.cancelSubscriptionAtPeriodEnd(), false);
  }

  protected handleRequestRefund(): void {
    void this.guardedLifecycleAction(() => this.facade.requestPaymentRefund(), true);
  }

  private async guardedLifecycleAction(
    action: () => Promise<void>,
    closeOnSuccess: boolean,
  ): Promise<void> {
    try {
      await action();
      if (closeOnSuccess) {
        this.isLifecycleModalOpen.set(false);
      }
    } catch (error) {
      this.isLifecycleModalOpen.set(false);
      this.facade.recordProblem(error);
    }
  }

  /** Los fallos HTTP llegan como Rfc9457ProblemError y se reflejan en los estados ERROR / QUOTA_LOCKED_403. */
  private async guarded(action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.facade.recordProblem(error);
    }
  }
}
