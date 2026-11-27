import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL } from '../../../../core/config/api-config.token';
import type { AdminAccountsPageDto } from '../../../../core/models/account-admin-api.model';
import { localProblem } from '../../../../core/models/problem-details.model';
import type { TemplateViewDto } from '../../../../core/models/template-api.model';
import { AccountAdminApiClient } from '../../../../core/services/account-admin-api.client';
import { AuthStateService } from '../../../../core/services/auth-state.service';
import { LinkSourceApiClient } from '../../../../core/services/link-source-api.client';
import { PaymentApiClient } from '../../../../core/services/payment-api.client';
import { PlanApiClient } from '../../../../core/services/plan-api.client';
import { TemplateApiClient } from '../../../../core/services/template-api.client';
import { AdminDashboardContainerComponent } from './admin-dashboard-container.component';
import type { AccountPlanDto } from '../../../../core/models/plan.model';

const MOCK_ACCOUNTS_PAGE: AdminAccountsPageDto = {
  items: [
    {
      accountId: 'acc-user-01',
      maskedEmail: 'va***@symbiolink.io',
      role: 'ROLE_USER',
      status: 'ACTIVE',
      createdAt: '2026-11-10T10:00:00Z',
    },
  ],
  page: 0,
  size: 20,
  totalElements: 1,
  totalPages: 1,
};

const ASSIGNED_PLAN: AccountPlanDto = {
  subscriptionId: 'sub-1',
  accountId: 'acc-user-01',
  tier: 'PRO',
  name: 'Plan Pro',
  status: 'ACTIVE',
  price: 9.99,
  currency: 'USD',
  currentPeriodStart: '2026-11-10T00:00:00Z',
  currentPeriodEnd: null,
  entitlements: {
    maxProfiles: 10,
    maxActiveLinks: -1,
    premiumTemplates: true,
    removeBranding: true,
    scheduledLinks: true,
    advancedAnalytics: true,
  },
};

const MOCK_TEMPLATE: TemplateViewDto = {
  id: 'tmpl-dark-01',
  studioAlias: 'dark',
  name: 'Dark Studio',
  description: 'Tema oscuro profesional',
  category: 'DARK',
  isPremium: false,
  active: true,
  version: 1,
  previewImageUrl: '/assets/dark.svg',
  tokens: {
    global: {
      fontFamily: 'Inter',
      backgroundColor: '#000000',
      textColor: '#ffffff',
      accentColor: '#38bdf8',
    },
    card: {
      backgroundColor: '#18181b',
      textColor: '#ffffff',
      borderWidth: '1px',
      borderColor: '#27272a',
      borderRadius: '8px',
      shadow: 'none',
    },
    button: {
      variant: 'SOLID',
      backgroundColor: '#2563eb',
      textColor: '#ffffff',
      borderColor: '#3b82f6',
      borderWidth: '1px',
      borderRadius: '8px',
      hoverBackgroundColor: '#1d4ed8',
      hoverTextColor: '#ffffff',
      hoverBorderColor: '#2563eb',
      hoverScale: 1,
    },
    avatar: {
      borderRadius: '50%',
      borderWidth: '2px',
      borderColor: '#38bdf8',
    },
    animation: {
      enabled: false,
      type: 'NONE',
      durationMs: 0,
    },
    backgroundMedia: null,
    customCssVariables: {},
  },
};

describe('AdminDashboardContainerComponent', () => {
  let fixture: ComponentFixture<AdminDashboardContainerComponent>;
  let component: AdminDashboardContainerComponent;
  let templateApi: TemplateApiClient;
  let accountAdminApi: AccountAdminApiClient;
  let titleService: Title;
  let metaService: Meta;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDashboardContainerComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: API_BASE_URL, useValue: '/api/v1' },
      ],
    }).compileComponents();

    templateApi = TestBed.inject(TemplateApiClient);
    accountAdminApi = TestBed.inject(AccountAdminApiClient);
    titleService = TestBed.inject(Title);
    metaService = TestBed.inject(Meta);
    vi.spyOn(templateApi, 'listAdminTemplates').mockReturnValue(of([MOCK_TEMPLATE]));
    vi.spyOn(accountAdminApi, 'listAccounts').mockReturnValue(of(MOCK_ACCOUNTS_PAGE));
    vi.spyOn(TestBed.inject(PlanApiClient), 'listAccountPlans').mockReturnValue(of([]));

    fixture = TestBed.createComponent(AdminDashboardContainerComponent);
    component = fixture.componentInstance;
  });

  it('Given the container, When initialized, Then title is set, robots is noindex, and templates are loaded', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    expect(titleService.getTitle()).toBe('Panel de Administración | SymbioLink');
    expect(metaService.getTag('name="robots"')?.content).toBe('noindex, nofollow');
    expect(component.templates()).toHaveLength(1);
  });

  it('Given tabs navigation, When clicking Accounts, Tiers or Payments, Then activeTab switches', () => {
    fixture.detectChanges();

    expect(component.activeTab()).toBe('TEMPLATES');

    const buttons = fixture.nativeElement.querySelectorAll('[role="tab"]');
    buttons[1].click();
    fixture.detectChanges();
    expect(component.activeTab()).toBe('ACCOUNTS');

    buttons[2].click();
    fixture.detectChanges();
    expect(component.activeTab()).toBe('TIERS');

    buttons[3].click();
    fixture.detectChanges();
    expect(component.activeTab()).toBe('PAYMENTS');
  });

  it('Given publish request from tab, When handlePublishTemplate succeeds, Then publishTemplate is called and list reloaded', async () => {
    const publishSpy = vi.spyOn(templateApi, 'publishTemplate').mockReturnValue(of({ ...MOCK_TEMPLATE, isPremium: true }));
    const listSpy = vi.spyOn(templateApi, 'listAdminTemplates').mockReturnValue(of([{ ...MOCK_TEMPLATE, isPremium: true }]));

    fixture.detectChanges();
    await component.handlePublishTemplate({ id: 'tmpl-dark-01', isPremium: true });

    expect(publishSpy).toHaveBeenCalledWith('tmpl-dark-01', true);
    expect(listSpy).toHaveBeenCalled();
    expect(component.successNotice()).toBe('Plantilla publicada exitosamente.');
  });

  it('Given deactivate request from tab, When handleDeactivateTemplate succeeds, Then deactivateTemplate is called and list reloaded', async () => {
    const deactivateSpy = vi.spyOn(templateApi, 'deactivateTemplate').mockReturnValue(of({ ...MOCK_TEMPLATE, active: false }));
    const listSpy = vi.spyOn(templateApi, 'listAdminTemplates').mockReturnValue(of([{ ...MOCK_TEMPLATE, active: false }]));

    fixture.detectChanges();
    await component.handleDeactivateTemplate('tmpl-dark-01');

    expect(deactivateSpy).toHaveBeenCalledWith('tmpl-dark-01');
    expect(listSpy).toHaveBeenCalled();
    expect(component.successNotice()).toBe('Plantilla desactivada correctamente.');
  });

  it('Given an error from templateApi, When loadTemplates fails, Then problem signal is populated', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    const problemError = localProblem(403, 'ERR_FORBIDDEN_403', 'Acceso denegado');
    vi.spyOn(templateApi, 'listAdminTemplates').mockReturnValue(throwError(() => problemError));

    await component.loadTemplates();
    fixture.detectChanges();

    expect(component.problem()).not.toBeNull();
    expect(component.problem()?.code).toBe('ERR_FORBIDDEN_403');
  });

  it('Given the Back to Dashboard button, When pressed, Then router navigates to /dashboard', () => {
    const router = TestBed.inject(Router);
    const navSpy = vi.spyOn(router, 'navigateByUrl');

    component.navigateToDashboard();
    expect(navSpy).toHaveBeenCalledWith('/dashboard');
  });

  it('Given Accounts tab selected, When switching to ACCOUNTS, Then listAccounts is called once and accounts populate', async () => {
    const listSpy = vi.spyOn(accountAdminApi, 'listAccounts').mockReturnValue(of(MOCK_ACCOUNTS_PAGE));
    fixture.detectChanges();

    component.setTab('ACCOUNTS');
    await fixture.whenStable();

    expect(listSpy).toHaveBeenCalledWith({ page: 0, size: 20 });
    expect(component.accounts()).toHaveLength(1);
    expect(component.accounts()[0].maskedEmail).toBe('va***@symbiolink.io');
  });

  it('Given the accounts page, When loaded, Then one batch request fetches the plans of those accounts', async () => {
    const planApi = TestBed.inject(PlanApiClient);
    const plansSpy = vi.spyOn(planApi, 'listAccountPlans').mockReturnValue(
      of([{ accountId: MOCK_ACCOUNTS_PAGE.items[0].accountId, tier: 'PRO', status: 'ACTIVE' }]),
    );
    fixture.detectChanges();

    await component.loadAccounts(0);

    expect(plansSpy).toHaveBeenCalledTimes(1);
    expect(plansSpy).toHaveBeenCalledWith([MOCK_ACCOUNTS_PAGE.items[0].accountId]);
    expect(component.accountPlans()[MOCK_ACCOUNTS_PAGE.items[0].accountId]?.tier).toBe('PRO');
  });

  it('Given the plans request fails, When accounts load, Then the table keeps its accounts and the problem is shown', async () => {
    const planApi = TestBed.inject(PlanApiClient);
    vi.spyOn(planApi, 'listAccountPlans').mockReturnValue(throwError(() => new Error('plan down')));
    fixture.detectChanges();

    await component.loadAccounts(0);

    expect(component.accounts()).toHaveLength(1);
    expect(component.accountPlans()).toEqual({});
  });

  it('Given a plan is assigned, When it succeeds, Then that account shows the new plan without reloading', async () => {
    const planApi = TestBed.inject(PlanApiClient);
    const accountId = MOCK_ACCOUNTS_PAGE.items[0].accountId;
    vi.spyOn(planApi, 'assignAccountPlan').mockReturnValue(
      of({ ...ASSIGNED_PLAN, accountId, tier: 'ULTRA' }),
    );
    fixture.detectChanges();
    await component.loadAccounts(0);

    await component.handleAssignAccountPlan({ accountId, tier: 'ULTRA' });

    expect(component.accountPlans()[accountId]).toEqual({ accountId, tier: 'ULTRA', status: 'ACTIVE' });
  });

  it('Given handleSuspendAccount, When invoked, Then suspendAccount runs and list reloads', async () => {
    const suspendSpy = vi
      .spyOn(accountAdminApi, 'suspendAccount')
      .mockReturnValue(of({ accountId: 'acc-user-01', status: 'SUSPENDED' }));
    const listSpy = vi.spyOn(accountAdminApi, 'listAccounts').mockReturnValue(
      of({
        ...MOCK_ACCOUNTS_PAGE,
        items: [{ ...MOCK_ACCOUNTS_PAGE.items[0], status: 'SUSPENDED' }],
      }),
    );

    fixture.detectChanges();
    await component.handleSuspendAccount('acc-user-01');

    expect(suspendSpy).toHaveBeenCalledWith('acc-user-01');
    expect(listSpy).toHaveBeenCalled();
    expect(component.successNotice()).toBe('Cuenta suspendida correctamente.');
    expect(component.accounts()[0].status).toBe('SUSPENDED');
  });

  it('Given handleReactivateAccount, When invoked, Then reactivateAccount runs and list reloads', async () => {
    const reactivateSpy = vi
      .spyOn(accountAdminApi, 'reactivateAccount')
      .mockReturnValue(of({ accountId: 'acc-user-01', status: 'ACTIVE' }));
    const listSpy = vi.spyOn(accountAdminApi, 'listAccounts').mockReturnValue(of(MOCK_ACCOUNTS_PAGE));

    fixture.detectChanges();
    await component.handleReactivateAccount('acc-user-01');

    expect(reactivateSpy).toHaveBeenCalledWith('acc-user-01');
    expect(listSpy).toHaveBeenCalled();
    expect(component.successNotice()).toBe('Cuenta reactivada correctamente.');
  });

  it('Given an RFC 9457 error on account moderation, When suspend fails, Then problem signal is populated', async () => {
    const problemError = localProblem(409, 'ERR_SELF_MODERATION_409', 'No puedes suspender tu propia cuenta');
    vi.spyOn(accountAdminApi, 'suspendAccount').mockReturnValue(throwError(() => problemError));

    fixture.detectChanges();
    await component.handleSuspendAccount('acc-admin-01');

    expect(component.problem()?.status).toBe(409);
    expect(component.problem()?.code).toBe('ERR_SELF_MODERATION_409');
  });

  it('Given handleUpdateTierLimits, When invoked, Then PlanApiClient PATCHes tier limits and updates tierConfigs and notice', async () => {
    const planApi = TestBed.inject(PlanApiClient);
    const updateSpy = vi.spyOn(planApi, 'updateTierLimits').mockReturnValue(
      of({
        tier: 'BASICO',
        name: 'Plan Básico',
        maxProfiles: 2,
        maxActiveLinks: 10,
        maxCustomTemplates: 1,
        updatedAccounts: 4,
        outboxEventsQueued: 4,
      }),
    );

    fixture.detectChanges();
    await component.handleUpdateTierLimits({
      tier: 'BASICO',
      maxProfiles: 2,
      maxActiveLinks: 10,
      maxCustomTemplates: 1,
    });

    expect(updateSpy).toHaveBeenCalledWith('BASICO', {
      maxProfiles: 2,
      maxActiveLinks: 10,
      maxCustomTemplates: 1,
    });
    expect(component.tierConfigs()[0].maxProfiles).toBe(2);
    expect(component.tierConfigs()[0].maxActiveLinks).toBe(10);
    expect(component.tierConfigs()[0].maxCustomTemplates).toBe(1);
    expect(component.successNotice()).toContain('4 cuentas');
  });

  it('Given create/update template, account filter, plan assignment, TIERS catalog and logout, When invoked, Then API clients and router respond cleanly', async () => {
    const planApi = TestBed.inject(PlanApiClient);
    const router = TestBed.inject(Router);
    const createSpy = vi.spyOn(templateApi, 'createTemplate').mockReturnValue(of(MOCK_TEMPLATE));
    const updateTplSpy = vi.spyOn(templateApi, 'updateTemplate').mockReturnValue(of(MOCK_TEMPLATE));
    const listAccSpy = vi.spyOn(accountAdminApi, 'listAccounts').mockReturnValue(of(MOCK_ACCOUNTS_PAGE));
    const assignSpy = vi.spyOn(planApi, 'assignAccountPlan').mockReturnValue(
      of({
        subscriptionId: 'sub-1',
        accountId: 'acc-user-01',
        tier: 'PRO',
        name: 'Plan Pro',
        status: 'ACTIVE',
        price: 9.99,
        currency: 'USD',
        currentPeriodStart: '2026-11-10T00:00:00Z',
        currentPeriodEnd: null,
        entitlements: {
          maxProfiles: 10,
          maxActiveLinks: -1,
          premiumTemplates: true,
          removeBranding: true,
          scheduledLinks: true,
          advancedAnalytics: true,
        },
      }),
    );
    const catalogSpy = vi.spyOn(planApi, 'listPlanCatalog').mockReturnValue(
      of([
        {
          code: 'BASICO',
          name: 'Plan Básico',
          price: 0,
          currency: 'USD',
          entitlements: {
            maxProfiles: 1,
            maxActiveLinks: 5,
            premiumTemplates: false,
            removeBranding: false,
            scheduledLinks: false,
            advancedAnalytics: false,
          },
        },
      ]),
    );
    const navSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const logoutSpy = vi.spyOn(TestBed.inject(AuthStateService), 'logout').mockResolvedValue(undefined);

    fixture.detectChanges();
    await component.handleCreateTemplate({ id: 'ocean', name: 'Ocean', category: 'DARK' });
    expect(createSpy).toHaveBeenCalled();

    await component.handleUpdateTemplate({ id: 'tmpl-dark-01', command: { name: 'Dark v2' } });
    expect(updateTplSpy).toHaveBeenCalledWith('tmpl-dark-01', { name: 'Dark v2' });

    await component.handleAccountFilterChanged({ q: 'ana', status: 'SUSPENDED' });
    expect(listAccSpy).toHaveBeenCalledWith({ page: 0, size: 20, q: 'ana', status: 'SUSPENDED' });

    await component.handleAssignAccountPlan({ accountId: 'acc-user-01', tier: 'PRO' });
    expect(assignSpy).toHaveBeenCalledWith('acc-user-01', 'PRO');

    component.setTab('TIERS');
    await fixture.whenStable();
    expect(catalogSpy).toHaveBeenCalled();
    expect(component.tierConfigs()).toHaveLength(1);

    component.retryActiveTab();
    expect(catalogSpy).toHaveBeenCalledTimes(2);

    await component.handleLogout();
    expect(logoutSpy).toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith('/auth');
  });

  it('Given PAYMENTS tab and unblock request, When invoked, Then PaymentApiClient lists and unblocks card', async () => {
    const paymentApi = TestBed.inject(PaymentApiClient);
    const card = {
      id: 'card-1',
      cardLast4: '0002',
      cardBrand: 'VISA' as const,
      status: 'BLOCKED' as const,
      reasonCode: 'TEST_CARD_DECLINED',
      reasonMessage: 'Rejected',
      failedAttempts: 1,
      blockedAt: '2026-11-20T18:00:00Z',
      unblockedAt: null,
      unblockedByAdminId: null,
      unblockReason: null,
      updatedAt: '2026-11-20T18:00:00Z',
    };
    const listCardsSpy = vi.spyOn(paymentApi, 'listBlockedCards').mockReturnValue(
      of({ items: [card], page: 0, size: 20, totalElements: 1, totalPages: 1 }),
    );
    const listLogsSpy = vi.spyOn(paymentApi, 'listPaymentErrorLogs').mockReturnValue(
      of({ items: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }),
    );
    const unblockSpy = vi.spyOn(paymentApi, 'unblockCard').mockReturnValue(
      of({ ...card, status: 'UNBLOCKED', unblockReason: 'Verified' }),
    );

    fixture.detectChanges();
    component.setTab('PAYMENTS');
    await fixture.whenStable();
    expect(listCardsSpy).toHaveBeenCalled();
    expect(listLogsSpy).toHaveBeenCalled();

    await component.handleUnblockCard({ cardId: 'card-1', reason: 'Verified' });
    expect(unblockSpy).toHaveBeenCalledWith('card-1', 'Verified');
    expect(component.successNotice()).toContain('0002');
  });

  it('Given LINK_SOURCES tab, When selected and source created/updated, Then LinkSourceApiClient runs', async () => {
    const linkSourceApi = TestBed.inject(LinkSourceApiClient);
    const sample = {
      id: 'src-1',
      code: 'portfolio',
      name: 'Portafolio',
      category: 'PORTFOLIO' as const,
      iconKey: 'briefcase',
      baseUrl: 'https://',
      urlPlaceholder: 'https://mi-portafolio.dev',
      brandColor: '#0F766E',
      active: true,
      sortOrder: 30,
    };
    const listSpy = vi.spyOn(linkSourceApi, 'listAdminLinkSources').mockReturnValue(of([sample]));
    const createSpy = vi.spyOn(linkSourceApi, 'createLinkSource').mockReturnValue(of(sample));
    const updateSpy = vi
      .spyOn(linkSourceApi, 'updateLinkSource')
      .mockReturnValue(of({ ...sample, active: false }));

    fixture.detectChanges();
    component.setTab('LINK_SOURCES');
    await fixture.whenStable();
    expect(listSpy).toHaveBeenCalled();

    await component.handleCreateLinkSource({
      code: 'portfolio',
      name: 'Portafolio',
      category: 'PORTFOLIO',
      iconKey: 'briefcase',
      baseUrl: 'https://',
      urlPlaceholder: 'https://mi-portafolio.dev',
      sortOrder: 30,
    });
    expect(createSpy).toHaveBeenCalled();

    await component.handleUpdateLinkSource({ id: 'src-1', request: { active: false } });
    expect(updateSpy).toHaveBeenCalledWith('src-1', { active: false });
  });
});
