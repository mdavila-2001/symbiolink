import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type {
  AdminAccountItemDto,
  AdminAccountsQuery,
} from '../../../../core/models/account-admin-api.model';
import type { PlanCatalogItemDto } from '../../../../core/models/plan.model';
import { isRfc9457ProblemError, localProblem } from '../../../../core/models/problem-details.model';
import type {
  CreateTemplateCommand,
  TemplateViewDto,
  UpdateTemplateCommand,
} from '../../../../core/models/template-api.model';
import type { ProblemDetails, PlanCode } from '../../../../core/models/view-state.model';
import { AccountAdminApiClient } from '../../../../core/services/account-admin-api.client';
import { AuthStateService } from '../../../../core/services/auth-state.service';
import { PlanApiClient } from '../../../../core/services/plan-api.client';
import { TemplateApiClient } from '../../../../core/services/template-api.client';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { BrandComponent } from '../../../../shared/components/molecules/brand/brand.component';
import { ProblemDetailsBannerComponent } from '../../../../shared/components/view-states/problem-details-banner/problem-details-banner.component';
import {
  AdminAccountsTabComponent,
  type AccountFilterCriteria,
  type AccountPlanAssignmentEvent,
  type AccountStatusChoice,
} from '../../components/admin-accounts-tab/admin-accounts-tab.component';
import {
  AdminPlansTabComponent,
  DEFAULT_TIERS_CONFIG,
  type PlanTierConfig,
  type TierLimitsUpdateEvent,
} from '../../components/admin-plans-tab/admin-plans-tab.component';
import { AdminTemplatesTabComponent } from '../../components/admin-templates-tab/admin-templates-tab.component';

export type AdminTab = 'TEMPLATES' | 'ACCOUNTS' | 'TIERS';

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
    BadgeComponent,
    ButtonComponent,
    BrandComponent,
    ProblemDetailsBannerComponent,
    AdminTemplatesTabComponent,
    AdminAccountsTabComponent,
    AdminPlansTabComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-dashboard-container.component.html',
  styleUrl: './admin-dashboard-container.component.css',
})
export class AdminDashboardContainerComponent implements OnInit {
  private readonly auth = inject(AuthStateService);
  private readonly templateApi = inject(TemplateApiClient);
  private readonly accountAdminApi = inject(AccountAdminApiClient);
  private readonly planApi = inject(PlanApiClient);
  private readonly router = inject(Router);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);

  readonly activeTab = signal<AdminTab>('TEMPLATES');
  readonly templates = signal<readonly TemplateViewDto[]>([]);
  readonly loading = signal<boolean>(false);
  readonly actionInProgressId = signal<string | null>(null);

  readonly accounts = signal<readonly AdminAccountItemDto[]>([]);
  readonly accountsLoading = signal<boolean>(false);
  readonly accountsPage = signal<number>(0);
  readonly accountsTotalElements = signal<number>(0);
  readonly accountsTotalPages = signal<number>(0);
  readonly accountActionInProgressId = signal<string | null>(null);
  readonly accountsQuery = signal<string>('');
  readonly accountsStatusFilter = signal<AccountStatusChoice>('ALL');

  readonly tierConfigs = signal<readonly PlanTierConfig[]>(DEFAULT_TIERS_CONFIG);
  readonly savingTier = signal<PlanCode | null>(null);

  readonly problem = signal<ProblemDetails | null>(null);
  readonly successNotice = signal<string | null>(null);
  readonly adminEmail = this.auth.email;

  private accountsLoaded = false;
  private tiersLoaded = false;

  ngOnInit(): void {
    this.titleService.setTitle(PAGE_TITLE);
    this.metaService.updateTag({ name: 'robots', content: ROBOTS_NOINDEX });
    void this.loadTemplates();
  }

  setTab(tab: AdminTab): void {
    this.activeTab.set(tab);
    this.problem.set(null);
    this.successNotice.set(null);
    if (tab === 'ACCOUNTS' && !this.accountsLoaded) {
      void this.loadAccounts(0);
    } else if (tab === 'TIERS' && !this.tiersLoaded) {
      void this.loadPlanCatalog();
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
    } catch (error) {
      this.handleError(error);
    } finally {
      this.accountsLoading.set(false);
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
        }),
      );
      this.tierConfigs.update((list) =>
        list.map((item) =>
          item.code === updated.tier
            ? { ...item, maxProfiles: updated.maxProfiles, maxActiveLinks: updated.maxActiveLinks }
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
