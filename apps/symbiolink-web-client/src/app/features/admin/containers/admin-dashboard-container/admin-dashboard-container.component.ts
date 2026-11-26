import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type {
  AdminAccountItemDto,
  AdminAccountsQuery,
} from '../../../../core/models/account-admin-api.model';
import type {
  AdminBlockedCardsQuery,
  AdminPaymentErrorLogsQuery,
  BlockedCardDto,
  PaymentErrorLogDto,
} from '../../../../core/models/payment-api.model';
import type { AccountPlanSummaryDto, PlanCatalogItemDto } from '../../../../core/models/plan.model';
import { isRfc9457ProblemError, localProblem } from '../../../../core/models/problem-details.model';
import type {
  CreateLinkSourceRequest,
  LinkSourceDto,
} from '../../../../core/models/profile-api.model';
import type {
  CreateTemplateCommand,
  TemplateViewDto,
  UpdateTemplateCommand,
} from '../../../../core/models/template-api.model';
import type { ProblemDetails, PlanCode } from '../../../../core/models/view-state.model';
import { AccountAdminApiClient } from '../../../../core/services/account-admin-api.client';
import { AuthStateService } from '../../../../core/services/auth-state.service';
import { LinkSourceApiClient } from '../../../../core/services/link-source-api.client';
import { MediaApiClient } from '../../../../core/services/media-api.client';
import { PaymentApiClient } from '../../../../core/services/payment-api.client';
import { PlanApiClient } from '../../../../core/services/plan-api.client';
import { TemplateApiClient } from '../../../../core/services/template-api.client';
import type { TabItem } from '../../../../shared/components/atoms/atoms.model';
import { ProblemDetailsBannerComponent } from '../../../../shared/components/view-states/problem-details-banner/problem-details-banner.component';
import { AdminSidebarComponent } from '../../components/admin-sidebar/admin-sidebar.component';
import {
  AdminAccountsTabComponent,
  type AccountFilterCriteria,
  type AccountPlanAssignmentEvent,
  type AccountStatusChoice,
} from '../../components/admin-accounts-tab/admin-accounts-tab.component';
import {
  AdminLinkSourcesTabComponent,
  type AdminLinkSourceUpdateEvent,
} from '../../components/admin-link-sources-tab/admin-link-sources-tab.component';
import {
  AdminPaymentsTabComponent,
  type BlockedCardsFilterEvent,
  type BlockedStatusChoice,
  type ErrorLogsFilterEvent,
  type UnblockCardSubmitEvent,
} from '../../components/admin-payments-tab/admin-payments-tab.component';
import {
  AdminPlansTabComponent,
  DEFAULT_TIERS_CONFIG,
  type PlanTierConfig,
  type TierLimitsUpdateEvent,
} from '../../components/admin-plans-tab/admin-plans-tab.component';
import {
  type TemplateMediaTarget,
  type TemplateMediaUploadedPayload,
  type TemplateMediaUploadEvent,
} from '../../components/admin-templates-tab/admin-template-draft.model';
import { AdminTemplatesTabComponent } from '../../components/admin-templates-tab/admin-templates-tab.component';

export type AdminTab = 'TEMPLATES' | 'ACCOUNTS' | 'TIERS' | 'PAYMENTS' | 'LINK_SOURCES';

const ADMIN_TEMPLATE_MEDIA_PROFILE_ID = '00000000-0000-4000-8000-0000000000a1';

const ADMIN_TABS: readonly TabItem[] = [
  { id: 'TEMPLATES', label: 'Catálogo de Templates' },
  { id: 'ACCOUNTS', label: 'Moderación de Cuentas' },
  { id: 'TIERS', label: 'Límites de Niveles' },
  { id: 'PAYMENTS', label: 'Pagos y Tarjetas' },
  { id: 'LINK_SOURCES', label: 'Fuentes de Enlaces' },
];

const PAGE_TITLE = 'Panel de Administración | SymbioLink';
const ROBOTS_NOINDEX = 'noindex, nofollow';
const DEFAULT_ACCOUNTS_PAGE_SIZE = 20;
const GENERIC_ADMIN_ERROR = 'Ocurrió un error inesperado al procesar la operación administrativa.';

function toTierConfig(item: PlanCatalogItemDto): PlanTierConfig {
  return {
    code: item.code,
    name: item.name,
    priceLabel: `$${item.price.toFixed(2)} / mes`,
    maxProfiles: item.entitlements.maxProfiles,
    maxActiveLinks: item.entitlements.maxActiveLinks,
    ...(item.entitlements.maxCustomTemplates !== undefined
      ? { maxCustomTemplates: item.entitlements.maxCustomTemplates }
      : {}),
    premiumTemplates: item.entitlements.premiumTemplates,
    removeBranding: item.entitlements.removeBranding,
    scheduledLinks: item.entitlements.scheduledLinks,
    advancedAnalytics: item.entitlements.advancedAnalytics,
  };
}

@Component({
  selector: 'app-admin-dashboard-container',
  standalone: true,
  imports: [
    AdminSidebarComponent,
    ProblemDetailsBannerComponent,
    AdminTemplatesTabComponent,
    AdminAccountsTabComponent,
    AdminPlansTabComponent,
    AdminPaymentsTabComponent,
    AdminLinkSourcesTabComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-dashboard-container.component.html',
  styleUrl: './admin-dashboard-container.component.css',
})
export class AdminDashboardContainerComponent implements OnInit {
  private readonly auth = inject(AuthStateService);
  private readonly templateApi = inject(TemplateApiClient);
  private readonly accountAdminApi = inject(AccountAdminApiClient);
  private readonly linkSourceApi = inject(LinkSourceApiClient);
  private readonly mediaApi = inject(MediaApiClient);
  private readonly paymentApi = inject(PaymentApiClient);
  private readonly planApi = inject(PlanApiClient);
  private readonly router = inject(Router);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);

  readonly adminTabs = ADMIN_TABS;
  readonly activeTab = signal<AdminTab>('TEMPLATES');
  readonly templates = signal<readonly TemplateViewDto[]>([]);
  readonly loading = signal<boolean>(false);
  readonly actionInProgressId = signal<string | null>(null);
  readonly uploadingTemplateMediaTarget = signal<TemplateMediaTarget | null>(null);
  readonly uploadedTemplateMedia = signal<TemplateMediaUploadedPayload | null>(null);
  private mediaUploadSeq = 0;

  readonly accounts = signal<readonly AdminAccountItemDto[]>([]);
  readonly accountsLoading = signal<boolean>(false);
  readonly accountPlans = signal<Readonly<Record<string, AccountPlanSummaryDto>>>({});
  readonly accountsPage = signal<number>(0);
  readonly accountsTotalElements = signal<number>(0);
  readonly accountsTotalPages = signal<number>(0);
  readonly accountActionInProgressId = signal<string | null>(null);
  readonly accountsQuery = signal<string>('');
  readonly accountsStatusFilter = signal<AccountStatusChoice>('ALL');

  readonly tierConfigs = signal<readonly PlanTierConfig[]>(DEFAULT_TIERS_CONFIG);
  readonly savingTier = signal<PlanCode | null>(null);

  readonly blockedCards = signal<readonly BlockedCardDto[]>([]);
  readonly blockedCardsLoading = signal<boolean>(false);
  readonly blockedCardsPage = signal<number>(0);
  readonly blockedCardsTotalPages = signal<number>(0);
  readonly blockedCardsTotalElements = signal<number>(0);
  readonly blockedStatusFilter = signal<BlockedStatusChoice>('ALL');
  readonly blockedLast4Filter = signal<string>('');

  readonly errorLogs = signal<readonly PaymentErrorLogDto[]>([]);
  readonly errorLogsLoading = signal<boolean>(false);
  readonly errorLogsPage = signal<number>(0);
  readonly errorLogsTotalPages = signal<number>(0);
  readonly errorLogsTotalElements = signal<number>(0);
  readonly logLast4Filter = signal<string>('');
  readonly logErrorCodeFilter = signal<string>('');
  readonly paymentActionInProgressId = signal<string | null>(null);

  readonly linkSources = signal<readonly LinkSourceDto[]>([]);
  readonly linkSourcesLoading = signal<boolean>(false);
  readonly linkSourceActionInProgressId = signal<string | null>(null);

  readonly problem = signal<ProblemDetails | null>(null);
  readonly successNotice = signal<string | null>(null);
  readonly adminEmail = this.auth.email;

  private accountsLoaded = false;
  private tiersLoaded = false;
  private paymentsLoaded = false;
  private linkSourcesLoaded = false;

  ngOnInit(): void {
    this.titleService.setTitle(PAGE_TITLE);
    this.metaService.updateTag({ name: 'robots', content: ROBOTS_NOINDEX });
    void this.loadTemplates();
  }

  onTabSelected(tabId: string): void {
    if (
      tabId === 'TEMPLATES' ||
      tabId === 'ACCOUNTS' ||
      tabId === 'TIERS' ||
      tabId === 'PAYMENTS' ||
      tabId === 'LINK_SOURCES'
    ) {
      this.setTab(tabId);
    }
  }

  setTab(tab: AdminTab): void {
    this.activeTab.set(tab);
    this.problem.set(null);
    this.successNotice.set(null);
    if (tab === 'ACCOUNTS' && !this.accountsLoaded) {
      void this.loadAccounts(0);
    } else if (tab === 'TIERS' && !this.tiersLoaded) {
      void this.loadPlanCatalog();
    } else if (tab === 'PAYMENTS' && !this.paymentsLoaded) {
      void this.loadPaymentsAudit();
    } else if (tab === 'LINK_SOURCES' && !this.linkSourcesLoaded) {
      void this.loadAdminLinkSources();
    }
  }

  async loadTemplates(): Promise<void> {
    this.loading.set(true);
    this.problem.set(null);
    try {
      const data = await firstValueFrom(this.templateApi.listAdminTemplates());
      this.templates.set(data);
    } catch (error) {
      this.handleError(error);
    } finally {
      this.loading.set(false);
    }
  }

  async loadPlanCatalog(): Promise<void> {
    this.problem.set(null);
    try {
      const catalog = await firstValueFrom(this.planApi.listPlanCatalog());
      if (catalog.length > 0) {
        this.tierConfigs.set(catalog.map(toTierConfig));
      }
      this.tiersLoaded = true;
    } catch (error) {
      this.handleError(error);
    }
  }

  async loadAccounts(page: number = this.accountsPage()): Promise<void> {
    this.accountsLoading.set(true);
    this.problem.set(null);
    try {
      const query = this.buildAccountsQuery(page);
      const result = await firstValueFrom(this.accountAdminApi.listAccounts(query));
      this.accounts.set(result.items);
      this.accountsPage.set(result.page);
      this.accountsTotalElements.set(result.totalElements);
      this.accountsTotalPages.set(result.totalPages);
      this.accountsLoaded = true;
      await this.loadAccountPlans(result.items);
    } catch (error) {
      this.handleError(error);
    } finally {
      this.accountsLoading.set(false);
    }
  }

  /** El plan es informativo: si ms-plan falla, la tabla sigue usable y muestra "Sin plan". */
  private async loadAccountPlans(accounts: readonly AdminAccountItemDto[]): Promise<void> {
    this.accountPlans.set({});
    if (accounts.length === 0) {
      return;
    }
    try {
      const ids = accounts.map((account) => account.accountId);
      const summaries = await firstValueFrom(this.planApi.listAccountPlans(ids));
      this.accountPlans.set(Object.fromEntries(summaries.map((item) => [item.accountId, item])));
    } catch (error) {
      this.handleError(error);
    }
  }

  async handleAccountFilterChanged(criteria: AccountFilterCriteria): Promise<void> {
    this.accountsQuery.set(criteria.q);
    this.accountsStatusFilter.set(criteria.status);
    await this.loadAccounts(0);
  }

  async handleCreateTemplate(command: CreateTemplateCommand): Promise<void> {
    if (this.actionInProgressId() !== null) {
      return;
    }
    this.actionInProgressId.set(command.id);
    this.problem.set(null);
    try {
      await firstValueFrom(this.templateApi.createTemplate(command));
      this.successNotice.set('Borrador de plantilla creado correctamente.');
      await this.loadTemplates();
    } catch (error) {
      this.handleError(error);
    } finally {
      this.actionInProgressId.set(null);
    }
  }

  async handleUpdateTemplate(payload: { id: string; command: UpdateTemplateCommand }): Promise<void> {
    if (this.actionInProgressId() !== null) {
      return;
    }
    this.actionInProgressId.set(payload.id);
    this.problem.set(null);
    try {
      await firstValueFrom(this.templateApi.updateTemplate(payload.id, payload.command));
      this.successNotice.set('Plantilla actualizada correctamente.');
      await this.loadTemplates();
    } catch (error) {
      this.handleError(error);
    } finally {
      this.actionInProgressId.set(null);
    }
  }

  async handlePublishTemplate(payload: { id: string; isPremium: boolean }): Promise<void> {
    if (this.actionInProgressId() !== null) {
      return;
    }
    this.actionInProgressId.set(payload.id);
    this.problem.set(null);
    try {
      await firstValueFrom(this.templateApi.publishTemplate(payload.id, payload.isPremium));
      this.successNotice.set('Plantilla publicada exitosamente.');
      await this.loadTemplates();
    } catch (error) {
      this.handleError(error);
    } finally {
      this.actionInProgressId.set(null);
    }
  }

  async handleUploadTemplateMedia(event: TemplateMediaUploadEvent): Promise<void> {
    if (this.uploadingTemplateMediaTarget() !== null) {
      return;
    }
    this.uploadingTemplateMediaTarget.set(event.target);
    this.problem.set(null);
    try {
      const uploaded = await firstValueFrom(
        this.mediaApi.uploadImage(ADMIN_TEMPLATE_MEDIA_PROFILE_ID, event.file, 'banner'),
      );
      this.mediaUploadSeq += 1;
      this.uploadedTemplateMedia.set({
        target: event.target,
        url: uploaded.publicUrl,
        seq: this.mediaUploadSeq,
      });
      this.successNotice.set(`Imagen WebP cargada para ${event.target === 'preview' ? 'portada' : 'fondo'}.`);
    } catch (error) {
      this.handleError(error);
    } finally {
      this.uploadingTemplateMediaTarget.set(null);
    }
  }

  async handleDeactivateTemplate(id: string): Promise<void> {
    if (this.actionInProgressId() !== null) {
      return;
    }
    this.actionInProgressId.set(id);
    this.problem.set(null);
    try {
      await firstValueFrom(this.templateApi.deactivateTemplate(id));
      this.successNotice.set('Plantilla desactivada correctamente.');
      await this.loadTemplates();
    } catch (error) {
      this.handleError(error);
    } finally {
      this.actionInProgressId.set(null);
    }
  }

  async handleSuspendAccount(accountId: string): Promise<void> {
    if (this.accountActionInProgressId() !== null) {
      return;
    }
    this.accountActionInProgressId.set(accountId);
    this.problem.set(null);
    try {
      await firstValueFrom(this.accountAdminApi.suspendAccount(accountId));
      this.successNotice.set('Cuenta suspendida correctamente.');
      await this.loadAccounts(this.accountsPage());
    } catch (error) {
      this.handleError(error);
    } finally {
      this.accountActionInProgressId.set(null);
    }
  }

  async handleReactivateAccount(accountId: string): Promise<void> {
    if (this.accountActionInProgressId() !== null) {
      return;
    }
    this.accountActionInProgressId.set(accountId);
    this.problem.set(null);
    try {
      await firstValueFrom(this.accountAdminApi.reactivateAccount(accountId));
      this.successNotice.set('Cuenta reactivada correctamente.');
      await this.loadAccounts(this.accountsPage());
    } catch (error) {
      this.handleError(error);
    } finally {
      this.accountActionInProgressId.set(null);
    }
  }

  async handleAssignAccountPlan(event: AccountPlanAssignmentEvent): Promise<void> {
    if (this.accountActionInProgressId() !== null) {
      return;
    }
    this.accountActionInProgressId.set(event.accountId);
    this.problem.set(null);
    try {
      const assigned = await firstValueFrom(
        this.planApi.assignAccountPlan(event.accountId, event.tier),
      );
      this.accountPlans.update((plans) => ({
        ...plans,
        [event.accountId]: {
          accountId: event.accountId,
          tier: assigned.tier,
          status: assigned.status,
        },
      }));
      this.successNotice.set(`Plan ${assigned.tier} asignado correctamente a la cuenta.`);
    } catch (error) {
      this.handleError(error);
    } finally {
      this.accountActionInProgressId.set(null);
    }
  }

  async handleUpdateTierLimits(event: TierLimitsUpdateEvent): Promise<void> {
    if (this.savingTier() !== null) {
      return;
    }
    this.savingTier.set(event.tier);
    this.problem.set(null);
    try {
      const updated = await firstValueFrom(
        this.planApi.updateTierLimits(event.tier, {
          maxProfiles: event.maxProfiles,
          maxActiveLinks: event.maxActiveLinks,
          ...(event.maxCustomTemplates !== undefined
            ? { maxCustomTemplates: event.maxCustomTemplates }
            : {}),
        }),
      );
      this.tierConfigs.update((list) =>
        list.map((item) =>
          item.code === updated.tier
            ? {
                ...item,
                maxProfiles: updated.maxProfiles,
                maxActiveLinks: updated.maxActiveLinks,
                ...(updated.maxCustomTemplates !== undefined
                  ? { maxCustomTemplates: updated.maxCustomTemplates }
                  : {}),
              }
            : item,
        ),
      );
      this.successNotice.set(
        `Límites de ${updated.tier} actualizados (${updated.updatedAccounts} cuentas, ${updated.outboxEventsQueued} eventos Outbox).`,
      );
    } catch (error) {
      this.handleError(error);
    } finally {
      this.savingTier.set(null);
    }
  }

  async loadPaymentsAudit(): Promise<void> {
    await Promise.all([
      this.loadBlockedCards(this.blockedCardsPage()),
      this.loadPaymentErrorLogs(this.errorLogsPage()),
    ]);
    this.paymentsLoaded = true;
  }

  async loadBlockedCards(page: number = this.blockedCardsPage()): Promise<void> {
    this.blockedCardsLoading.set(true);
    this.problem.set(null);
    try {
      const query: AdminBlockedCardsQuery = {
        page,
        size: DEFAULT_ACCOUNTS_PAGE_SIZE,
        ...(this.blockedStatusFilter() !== 'ALL' ? { status: this.blockedStatusFilter() as 'BLOCKED' | 'UNBLOCKED' } : {}),
        ...(this.blockedLast4Filter().length > 0 ? { last4: this.blockedLast4Filter() } : {}),
      };
      const result = await firstValueFrom(this.paymentApi.listBlockedCards(query));
      this.blockedCards.set(result.items);
      this.blockedCardsPage.set(result.page);
      this.blockedCardsTotalPages.set(result.totalPages);
      this.blockedCardsTotalElements.set(result.totalElements);
    } catch (error) {
      this.handleError(error);
    } finally {
      this.blockedCardsLoading.set(false);
    }
  }

  async loadPaymentErrorLogs(page: number = this.errorLogsPage()): Promise<void> {
    this.errorLogsLoading.set(true);
    this.problem.set(null);
    try {
      const query: AdminPaymentErrorLogsQuery = {
        page,
        size: DEFAULT_ACCOUNTS_PAGE_SIZE,
        ...(this.logLast4Filter().length > 0 ? { last4: this.logLast4Filter() } : {}),
        ...(this.logErrorCodeFilter().length > 0 ? { errorCode: this.logErrorCodeFilter() } : {}),
      };
      const result = await firstValueFrom(this.paymentApi.listPaymentErrorLogs(query));
      this.errorLogs.set(result.items);
      this.errorLogsPage.set(result.page);
      this.errorLogsTotalPages.set(result.totalPages);
      this.errorLogsTotalElements.set(result.totalElements);
    } catch (error) {
      this.handleError(error);
    } finally {
      this.errorLogsLoading.set(false);
    }
  }

  async handleBlockedFilterChanged(event: BlockedCardsFilterEvent): Promise<void> {
    this.blockedStatusFilter.set(event.status);
    this.blockedLast4Filter.set(event.last4);
    await this.loadBlockedCards(0);
  }

  async handleErrorLogsFilterChanged(event: ErrorLogsFilterEvent): Promise<void> {
    this.logLast4Filter.set(event.last4);
    this.logErrorCodeFilter.set(event.errorCode);
    await this.loadPaymentErrorLogs(0);
  }

  async handleUnblockCard(event: UnblockCardSubmitEvent): Promise<void> {
    if (this.paymentActionInProgressId() !== null) {
      return;
    }
    this.paymentActionInProgressId.set(event.cardId);
    this.problem.set(null);
    try {
      const unblocked = await firstValueFrom(
        this.paymentApi.unblockCard(event.cardId, event.reason),
      );
      this.successNotice.set(`Tarjeta •••• ${unblocked.cardLast4} desbloqueada correctamente.`);
      await this.loadBlockedCards(this.blockedCardsPage());
    } catch (error) {
      this.handleError(error);
    } finally {
      this.paymentActionInProgressId.set(null);
    }
  }

  async loadAdminLinkSources(): Promise<void> {
    this.linkSourcesLoading.set(true);
    this.problem.set(null);
    try {
      const items = await firstValueFrom(this.linkSourceApi.listAdminLinkSources());
      this.linkSources.set(items);
      this.linkSourcesLoaded = true;
    } catch (error) {
      this.handleError(error);
    } finally {
      this.linkSourcesLoading.set(false);
    }
  }

  async handleCreateLinkSource(request: CreateLinkSourceRequest): Promise<void> {
    if (this.linkSourceActionInProgressId() !== null) {
      return;
    }
    this.linkSourceActionInProgressId.set(request.code);
    this.problem.set(null);
    try {
      const created = await firstValueFrom(this.linkSourceApi.createLinkSource(request));
      this.successNotice.set(`Fuente ${created.name} agregada al catálogo.`);
      await this.loadAdminLinkSources();
    } catch (error) {
      this.handleError(error);
    } finally {
      this.linkSourceActionInProgressId.set(null);
    }
  }

  async handleUpdateLinkSource(event: AdminLinkSourceUpdateEvent): Promise<void> {
    if (this.linkSourceActionInProgressId() !== null) {
      return;
    }
    this.linkSourceActionInProgressId.set(event.id);
    this.problem.set(null);
    try {
      const updated = await firstValueFrom(
        this.linkSourceApi.updateLinkSource(event.id, event.request),
      );
      this.successNotice.set(`Fuente ${updated.name} actualizada correctamente.`);
      await this.loadAdminLinkSources();
    } catch (error) {
      this.handleError(error);
    } finally {
      this.linkSourceActionInProgressId.set(null);
    }
  }

  retryActiveTab(): void {
    const tab = this.activeTab();
    if (tab === 'ACCOUNTS') {
      void this.loadAccounts(this.accountsPage());
      return;
    }
    if (tab === 'TIERS') {
      void this.loadPlanCatalog();
      return;
    }
    if (tab === 'PAYMENTS') {
      void this.loadPaymentsAudit();
      return;
    }
    if (tab === 'LINK_SOURCES') {
      void this.loadAdminLinkSources();
      return;
    }
    void this.loadTemplates();
  }

  dismissNotice(): void {
    this.successNotice.set(null);
  }

  dismissProblem(): void {
    this.problem.set(null);
  }

  navigateToDashboard(): void {
    void this.router.navigateByUrl('/dashboard');
  }

  async handleLogout(): Promise<void> {
    await this.auth.logout();
    await this.router.navigateByUrl('/auth');
  }

  private buildAccountsQuery(page: number): AdminAccountsQuery {
    const q = this.accountsQuery().trim();
    const status = this.accountsStatusFilter();
    return {
      page,
      size: DEFAULT_ACCOUNTS_PAGE_SIZE,
      ...(q.length > 0 ? { q } : {}),
      ...(status !== 'ALL' ? { status } : {}),
    };
  }

  private handleError(error: unknown): void {
    if (isRfc9457ProblemError(error)) {
      this.problem.set(error.problem);
      return;
    }
    this.problem.set(localProblem(500, 'ERR_ADMIN_OPERATION', GENERIC_ADMIN_ERROR).problem);
  }
}
