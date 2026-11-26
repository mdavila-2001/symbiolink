import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  asStandardLink,
  LinkId,
  type BioLinkNode,
  type StandardLinkNode,
  ScheduleLinkCommand,
  UpdateLinkCommand,
} from '../../../../core/models/bio-link.model';
import type { ContentBlockDto } from '../../../../core/models/blocks-api.model';
import { StudioSectionTab } from '../../../../core/models/studio.model';
import { publicProfileUrl } from '../../../../core/models/public-site.model';
import { quotaLimitLabel } from '../../../../core/models/plan.model';
import {
  TemplateCategoryFilter,
  type TemplateTokens,
  ThemeTemplate,
} from '../../../../core/models/theme-template.model';
import { isRfc9457ProblemError } from '../../../../core/models/problem-details.model';
import { AuthStateService } from '../../../../core/services/auth-state.service';
import { MediaApiClient } from '../../../../core/services/media-api.client';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { ChangeablePlan, WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import type { TabItem } from '../../../../shared/components/atoms/atoms.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { LinkButtonComponent } from '../../../../shared/components/atoms/link-button/link-button.component';
import { SwitchComponent } from '../../../../shared/components/atoms/switch/switch.component';
import { TabListComponent } from '../../../../shared/components/atoms/tab-list/tab-list.component';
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
import {
  LiveDevicePreviewComponent,
  type StageItemActionEvent,
  type StageSelectionEvent,
} from '../../../live-preview/components/live-device-preview/live-device-preview.component';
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
import { StudioDesignPanelComponent } from '../../components/studio-design-panel/studio-design-panel.component';
import { StudioInspectorComponent } from '../../components/studio-inspector/studio-inspector.component';
import { SubscriptionAlertBannerComponent } from '../../components/subscription-alert-banner/subscription-alert-banner.component';
import { SubscriptionLifecycleModalComponent } from '../../components/subscription-lifecycle-modal/subscription-lifecycle-modal.component';
import { profileStatusLabel } from '../../../../core/models/status-labels';

type ProfileSectionFilter = 'ALL' | 'IDENTITY' | 'SOCIALS' | 'VISIBILITY';
const COPY_FEEDBACK_TIMEOUT_MS = 2500;
const STUDIO_TAB_SET: ReadonlySet<string> = new Set(['LINKS', 'BLOCKS', 'THEMES', 'DESIGN', 'PROFILE']);

@Component({
  selector: 'app-dashboard-home-container',
  standalone: true,
  imports: [
    RouterLink,
    DashboardNavbarComponent,
    PlanQuotaSummaryCardComponent,
    SubscriptionAlertBannerComponent,
    SubscriptionLifecycleModalComponent,
    PageHeaderComponent,
    PanelComponent,
    BadgeComponent,
    ButtonComponent,
    LinkButtonComponent,
    SwitchComponent,
    TabListComponent,
    LinkCreateFormComponent,
    LinkItemCardComponent,
    LiveDevicePreviewComponent,
    StudioInspectorComponent,
    StudioDesignPanelComponent,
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
  protected readonly profileStatusLabel = profileStatusLabel;

  protected readonly facade = inject(WorkspaceFacadeService);
  private readonly auth = inject(AuthStateService);
  private readonly mediaApi = inject(MediaApiClient);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly themeEngine = inject(ThemeEngineService);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);

  protected readonly state = this.facade.viewState;
  protected readonly isAdmin = computed<boolean>(() => this.auth.userRole() === 'ROLE_ADMIN');
  protected readonly activeTab = signal<StudioSectionTab>('LINKS');
  protected readonly profileSection = signal<ProfileSectionFilter>('ALL');
  protected readonly showMobilePreview = signal<boolean>(false);
  protected readonly copiedPublicUrl = signal<boolean>(false);
  protected readonly categoryFilter = signal<TemplateCategoryFilter>('ALL');
  protected readonly sortByClicks = signal<boolean>(false);
  protected readonly draggedNodeId = signal<LinkId | undefined>(undefined);
  protected readonly isLifecycleModalOpen = signal<boolean>(false);
  protected readonly isCreateProfileModalOpen = signal<boolean>(false);
  protected readonly createProfileError = signal<string | null>(null);
  protected readonly selectedStageItem = signal<StageSelectionEvent | null>(null);
  protected readonly rightInspectorMode = signal<'ELEMENT' | 'STYLE'>('ELEMENT');
  protected readonly studioBgUploadUrl = signal<string | null>(null);
  protected readonly uploadingStudioBg = signal<boolean>(false);

  protected readonly selectedLink = computed<StandardLinkNode | undefined>(() => {
    const sel = this.selectedStageItem();
    if (!sel || sel.category !== 'LINK') {
      return undefined;
    }
    const found = this.facade.nodes().find((node) => node.id === sel.id);
    return found ? asStandardLink(found) : undefined;
  });

  protected readonly selectedBlock = computed<ContentBlockDto | undefined>(() => {
    const sel = this.selectedStageItem();
    if (!sel || sel.category !== 'BLOCK') {
      return undefined;
    }
    return this.facade.blocks().find((block) => block.id === sel.id);
  });

  protected readonly selectedClicksCount = computed<number>(() => {
    const sel = this.selectedStageItem();
    return sel ? (this.facade.clicksByTargetId()[sel.id] ?? 0) : 0;
  });

  protected readonly displayedNodes = computed<readonly BioLinkNode[]>(() => {
    const list = this.facade.nodes();
    if (!this.sortByClicks()) {
      return list;
    }
    return list.toSorted(
      (a, b) => (asStandardLink(b)?.clicksCount ?? 0) - (asStandardLink(a)?.clicksCount ?? 0),
    );
  });

  protected readonly pageTitle = computed(
    () => `Estudio de presencia digital · ${this.facade.activeProfile().displayName}`,
  );

  protected readonly planLabel = computed(
    () => `Plan ${this.facade.quota().planCode} · ${this.facade.quota().monthlyPriceLabel}`,
  );

  protected readonly catalogSize = computed<number>(() => this.themeEngine.catalog().length);
  protected readonly isTwoColumnTab = computed<boolean>(
    () =>
      this.activeTab() === 'LINKS' ||
      this.activeTab() === 'THEMES' ||
      this.activeTab() === 'PROFILE',
  );
  protected readonly showInspector = computed<boolean>(
    () => this.activeTab() === 'BLOCKS' || this.activeTab() === 'DESIGN',
  );
  protected readonly publicUrlText = computed<string>(() =>
    publicProfileUrl(this.facade.activeProfile().username),
  );
  protected readonly profileQuotaText = computed<string>(
    () => `${this.facade.quota().usedProfiles} / ${quotaLimitLabel(this.facade.quota().maxProfiles)} perfiles activos`,
  );
  protected readonly profileSubTabs = computed<readonly TabItem[]>(() => [
    { id: 'ALL', label: 'Todo' },
    { id: 'IDENTITY', label: 'Identidad' },
    { id: 'SOCIALS', label: `Redes sociales (${this.facade.socialLinks().length}/8)` },
    { id: 'VISIBILITY', label: 'Visibilidad y marca' },
  ]);
  protected readonly displayedPreviewTheme = computed<ThemeTemplate>(
    () => this.facade.previewingTemplate() ?? this.facade.activeTheme(),
  );
  protected readonly previewActiveDesignName = computed<string | null>(() =>
    this.facade.previewingTemplate() ? null : (this.facade.activeCustomTemplate()?.name ?? null),
  );

  protected readonly themeVariables = computed<Readonly<Record<string, string>>>(() =>
    this.themeEngine.toCssVariablesMap(this.facade.effectiveThemeTokens()),
  );

  protected readonly catalogTemplates = computed<readonly ThemeTemplate[]>(() =>
    this.themeEngine.catalog(),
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
    if (requested && STUDIO_TAB_SET.has(requested)) {
      this.selectStudioTab(requested as StudioSectionTab);
    }
  }

  protected selectProfileSection(tabId: string): void {
    if (tabId === 'ALL' || tabId === 'IDENTITY' || tabId === 'SOCIALS' || tabId === 'VISIBILITY') {
      this.profileSection.set(tabId);
    }
  }

  protected toggleMobilePreview(): void {
    this.showMobilePreview.update((current) => !current);
  }

  protected async copyPublicUrl(): Promise<void> {
    const url = this.publicUrlText();
    if (typeof navigator !== 'undefined' && typeof navigator.clipboard?.writeText === 'function') {
      await navigator.clipboard.writeText(url).catch(() => undefined);
    }
    this.copiedPublicUrl.set(true);
    setTimeout(() => this.copiedPublicUrl.set(false), COPY_FEEDBACK_TIMEOUT_MS);
  }

  protected selectStudioTab(tab: StudioSectionTab): void {
    if (tab !== 'THEMES') {
      if (this.facade.previewingTemplate()) {
        this.facade.clearTemplatePreview();
      }
      this.facade.dismissThemeNotice();
    }
    this.activeTab.set(tab);
    if (tab === 'THEMES') {
      void this.themeEngine.syncCatalog();
    } else if (tab === 'DESIGN') {
      this.rightInspectorMode.set('STYLE');
      void this.facade.ensureCustomTemplatesLoaded();
    } else if (tab === 'PROFILE') {
      void this.facade.loadSocialLinks(this.facade.activeProfileId());
    } else if (tab === 'BLOCKS') {
      void this.facade.loadBlocks(this.facade.activeProfileId());
    }
  }

  protected setInspectorMode(mode: 'ELEMENT' | 'STYLE'): void {
    this.rightInspectorMode.set(mode);
    if (mode === 'STYLE') {
      void this.facade.ensureCustomTemplatesLoaded();
    }
  }

  protected handleStageSelect(selection: StageSelectionEvent): void {
    this.selectedStageItem.set(selection);
    this.rightInspectorMode.set('ELEMENT');
  }

  protected handleStageMove(event: StageItemActionEvent, offset: -1 | 1): void {
    if (event.category === 'LINK') {
      if (offset === -1) {
        this.facade.moveNodeUp(event.id);
      } else {
        this.facade.moveNodeDown(event.id);
      }
      return;
    }
    const list = [...this.facade.blocks()];
    const idx = list.findIndex((b) => b.id === event.id);
    const target = idx + offset;
    if (idx < 0 || target < 0 || target >= list.length) {
      return;
    }
    [list[idx], list[target]] = [list[target], list[idx]];
    void this.facade.reorderContentBlocks(list.map((b) => b.id));
  }

  protected handleStageToggleHide(event: StageItemActionEvent): void {
    if (event.category === 'LINK') {
      const node = this.facade.nodes().find((item) => item.id === event.id);
      if (node?.isActive) {
        this.facade.deactivateNode(event.id);
      } else {
        this.facade.activateNode(event.id);
      }
      return;
    }
    const block = this.facade.blocks().find((b) => b.id === event.id);
    if (block) {
      void this.facade.updateContentBlock(block.id, { active: !block.active });
    }
  }

  protected handleStageDelete(event: StageItemActionEvent): void {
    if (event.category === 'LINK') {
      this.facade.removeNode(event.id);
    } else {
      void this.facade.deleteContentBlock(event.id);
    }
    this.selectedStageItem.set(null);
  }

  protected handlePreviewTokens(tokens: TemplateTokens | null): void {
    this.facade.previewCustomTokens(tokens);
  }

  protected handleSaveCustomTemplate(payload: {
    readonly id?: string;
    readonly name: string;
    readonly baseTemplateId: string;
    readonly tokens: TemplateTokens;
  }): void {
    void this.facade.saveAndApplyCustomTemplate(payload);
  }

  protected async handleStudioBgUpload(file: File): Promise<void> {
    const profileId = this.facade.activeProfileId();
    if (!this.auth.isAuthenticated() || !profileId) {
      return;
    }
    this.uploadingStudioBg.set(true);
    try {
      const uploaded = await firstValueFrom(this.mediaApi.uploadImage(profileId, file, 'banner'));
      this.studioBgUploadUrl.set(uploaded.publicUrl);
    } catch (error) {
      this.facade.recordProblem(error);
    } finally {
      this.uploadingStudioBg.set(false);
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

  protected toggleSortByClicks(): void {
    this.sortByClicks.update((current) => !current);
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
