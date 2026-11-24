import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  BASICO_ANALYTICS_MAX_DAYS,
  buildUtcPresetRange,
  countInclusiveUtcDays,
  MAX_ANALYTICS_RANGE_DAYS,
  PRO_PRESET_DAYS,
  validateUtcDateRange,
  type AnalyticsDashboardDto,
  type StatsRangePreset,
} from '../../../../core/models/analytics-api.model';
import { isRfc9457ProblemError, localProblem } from '../../../../core/models/problem-details.model';
import {
  PRO_MONTHLY_PRICE_LABEL,
  ULTRA_MONTHLY_PRICE_LABEL,
  type PlanCode,
  type ProblemDetails,
  type QuotaLockContext,
  type ViewState,
} from '../../../../core/models/view-state.model';
import { AnalyticsApiClient } from '../../../../core/services/analytics-api.client';
import { AuthStateService } from '../../../../core/services/auth-state.service';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { DateInputComponent } from '../../../../shared/components/atoms/date-input/date-input.component';
import { LinkButtonComponent } from '../../../../shared/components/atoms/link-button/link-button.component';
import { SelectComponent } from '../../../../shared/components/atoms/select/select.component';
import type { SelectOption } from '../../../../shared/components/atoms/atoms.model';
import { PageHeaderComponent } from '../../../../shared/components/molecules/page-header/page-header.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import {
  EmptyStateCardComponent,
  ProblemDetailsBannerComponent,
  QuotaUpgradeModalComponent,
  SkeletonLoaderComponent,
} from '../../../../shared/components/view-states';
import { StudioSectionTab } from '../../../../core/models/studio.model';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { AnalyticsDailyChartComponent } from '../../components/analytics-daily-chart/analytics-daily-chart.component';
import { AnalyticsTopLinksComponent } from '../../components/analytics-top-links/analytics-top-links.component';
import { DashboardNavbarComponent } from '../../../dashboard/components/dashboard-navbar/dashboard-navbar.component';
import { DashboardQuickActionsComponent } from '../../../dashboard/components/dashboard-quick-actions/dashboard-quick-actions.component';

const PAGE_TITLE = 'Analíticas y Rendimiento | SymbioLink Studio';
const ROBOTS_NOINDEX = 'noindex, nofollow';

@Component({
  selector: 'app-analytics-stats-container',
  standalone: true,
  imports: [
    RouterLink,
    DashboardNavbarComponent,
    PageHeaderComponent,
    PanelComponent,
    BadgeComponent,
    ButtonComponent,
    LinkButtonComponent,
    SelectComponent,
    DateInputComponent,
    AnalyticsDailyChartComponent,
    AnalyticsTopLinksComponent,
    DashboardQuickActionsComponent,
    SkeletonLoaderComponent,
    EmptyStateCardComponent,
    QuotaUpgradeModalComponent,
    ProblemDetailsBannerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analytics-stats-container.component.html',
  styleUrl: './analytics-stats-container.component.css',
})
export class AnalyticsStatsContainerComponent implements OnInit {
  protected readonly facade = inject(WorkspaceFacadeService);
  private readonly auth = inject(AuthStateService);
  private readonly analyticsApi = inject(AnalyticsApiClient);
  private readonly router = inject(Router);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);

  private readonly defaultRange = buildUtcPresetRange(BASICO_ANALYTICS_MAX_DAYS);

  readonly uiState = signal<ViewState>('LOADING');
  readonly dashboard = signal<AnalyticsDashboardDto | undefined>(undefined);
  readonly activePreset = signal<StatsRangePreset>('7D');
  readonly customFrom = signal<string>(this.defaultRange.from);
  readonly customTo = signal<string>(this.defaultRange.to);
  readonly rangeError = signal<string | null>(null);
  readonly problem = signal<ProblemDetails | null>(null);
  readonly upgradeContext = signal<QuotaLockContext | undefined>(undefined);

  protected readonly isAdmin = computed<boolean>(() => this.auth.userRole() === 'ROLE_ADMIN');
  protected readonly catalogSize = computed<number>(() => this.themeEngine.catalog().length);
  protected readonly hasAdvancedAnalytics = computed<boolean>(
    () => this.facade.accountPlan()?.entitlements.advancedAnalytics === true,
  );

  protected readonly profileOptions = computed<readonly SelectOption[]>(() =>
    this.facade.profiles().map((profile) => ({
      value: profile.id,
      label: profile.username
        ? `${profile.displayName} (@${profile.username})`
        : profile.displayName,
    })),
  );

  protected readonly linkTitlesById = computed<Readonly<Record<string, string>>>(() => {
    const entries: Record<string, string> = {};
    for (const node of this.facade.nodes()) {
      entries[node.id] = node.kind === 'DIVIDER' ? (node.label ?? 'Separador') : node.title;
    }
    for (const social of this.facade.socialLinks()) {
      if (social.id) {
        entries[social.id] = social.sourceName?.trim() || social.sourceCode || social.platform;
      }
    }
    return entries;
  });

  protected readonly maxAllowedDays = computed<number>(() =>
    this.hasAdvancedAnalytics() ? MAX_ANALYTICS_RANGE_DAYS : BASICO_ANALYTICS_MAX_DAYS,
  );

  protected readonly planBadgeLabel = computed<string>(() =>
    this.hasAdvancedAnalytics()
      ? `Plan ${this.facade.quota().planCode} · hasta ${MAX_ANALYTICS_RANGE_DAYS} días UTC`
      : `Plan BASICO · ventana de ${BASICO_ANALYTICS_MAX_DAYS} días UTC`,
  );

  protected readonly activeQuotaLock = computed<QuotaLockContext>(
    () =>
      this.upgradeContext() ?? {
        reason: 'ADVANCED_ANALYTICS_REQUIRED',
        currentPlan: this.facade.quota().planCode,
        title: 'Analíticas históricas de 30–90 días requieren Plan Pro',
        detail:
          'Tu Plan Básico incluye los últimos 7 días UTC. Actualiza a Pro o Plan Ultra para inspeccionar series de hasta 90 días.',
        currentUsageLabel: `Límite actual: ${BASICO_ANALYTICS_MAX_DAYS} días UTC`,
        proBenefitLabel: `Activa Plan Pro (${PRO_MONTHLY_PRICE_LABEL}) o Plan Ultra (${ULTRA_MONTHLY_PRICE_LABEL}) para habilitar reportes históricos ampliados.`,
      },
  );

  ngOnInit(): void {
    this.titleService.setTitle(PAGE_TITLE);
    this.metaService.updateTag({ name: 'robots', content: ROBOTS_NOINDEX });
    // `OnInit` es síncrono (S6544): la carga corre sola y `initializeAnalytics` captura sus propios errores.
    void this.initializeAnalytics();
  }

  protected async initializeAnalytics(): Promise<void> {
    this.uiState.set('LOADING');
    try {
      if (this.auth.isAuthenticated() && this.facade.accountPlan() === undefined) {
        await this.facade.syncAccountPlan();
      }
      await this.loadDashboard(this.defaultRange.from, this.defaultRange.to);
    } catch (error) {
      this.handleError(error);
    }
  }

  protected async onProfileChanged(profileId: string): Promise<void> {
    if (!profileId || profileId === this.facade.activeProfileId()) {
      return;
    }
    this.facade.selectProfile(profileId);
    await this.loadDashboard(this.customFrom(), this.customTo());
  }

  protected async selectPreset(preset: StatsRangePreset): Promise<void> {
    this.rangeError.set(null);
    if (preset === 'CUSTOM') {
      this.activePreset.set('CUSTOM');
      return;
    }
    if (preset === '30D' && !this.hasAdvancedAnalytics()) {
      this.openAnalyticsQuotaLock();
      return;
    }
    const days = preset === '30D' ? PRO_PRESET_DAYS : BASICO_ANALYTICS_MAX_DAYS;
    const range = buildUtcPresetRange(days);
    this.activePreset.set(preset);
    this.customFrom.set(range.from);
    this.customTo.set(range.to);
    await this.loadDashboard(range.from, range.to);
  }

  protected async applyCustomRange(): Promise<void> {
    const from = this.customFrom().trim();
    const to = this.customTo().trim();
    const structuralError = validateUtcDateRange(from, to, MAX_ANALYTICS_RANGE_DAYS);
    if (structuralError !== null) {
      this.rangeError.set(structuralError);
      return;
    }
    const span = countInclusiveUtcDays(from, to) ?? BASICO_ANALYTICS_MAX_DAYS;
    if (span > BASICO_ANALYTICS_MAX_DAYS && !this.hasAdvancedAnalytics()) {
      this.openAnalyticsQuotaLock();
      return;
    }
    this.rangeError.set(null);
    this.activePreset.set('CUSTOM');
    await this.loadDashboard(from, to);
  }

  protected retryLoad(): Promise<void> {
    return this.loadDashboard(this.customFrom(), this.customTo());
  }

  protected readonly themeEngine = inject(ThemeEngineService);

  protected goToStudio(): void {
    void this.router.navigateByUrl('/dashboard');
  }

  protected goToStudioTab(tab: StudioSectionTab): void {
    void this.router.navigate(['/dashboard'], { queryParams: { tab } });
  }

  protected async handleLogout(): Promise<void> {
    await this.facade.signOut();
    await this.router.navigateByUrl('/auth');
  }

  protected async handleUpgradeRequested(plan: PlanCode): Promise<void> {
    try {
      await this.facade.changePlan(plan);
    } catch (error) {
      this.handleError(error);
    }
  }

  protected dismissQuotaModal(): void {
    this.upgradeContext.set(undefined);
    this.uiState.set(this.dashboard() ? 'LOADED' : 'EMPTY');
  }

  private openAnalyticsQuotaLock(): void {
    this.upgradeContext.set(undefined);
    this.uiState.set('QUOTA_LOCKED_403');
  }

  private async loadDashboard(from: string, to: string): Promise<void> {
    const profileId = this.facade.activeProfileId();
    if (!profileId) {
      this.uiState.set('EMPTY');
      return;
    }
    this.uiState.set('LOADING');
    this.problem.set(null);
    try {
      const response = await firstValueFrom(
        this.analyticsApi.getDashboard(profileId, { from, to }),
      );
      this.dashboard.set(response);
      this.uiState.set('LOADED');
    } catch (error) {
      this.handleError(error);
    }
  }

  private handleError(error: unknown): void {
    if (isRfc9457ProblemError(error) && error.problem.code === 'ERR_ANALYTICS_PERIOD_RESTRICTED_403') {
      this.openAnalyticsQuotaLock();
      return;
    }
    const resolved = isRfc9457ProblemError(error)
      ? error.problem
      : localProblem(500, 'ERR_ANALYTICS_UNAVAILABLE', String(error)).problem;
    this.problem.set(resolved);
    this.uiState.set('ERROR');
  }
}
