import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import type { AnalyticsDashboardDto } from '../models/analytics-api.model';
import {
  AccountQuotaSummary,
  asStandardLink,
  BioLinkNode,
  CreateLinkCommand,
  LinkId,
  LoginCredentialsCommand,
  ProfileId,
  PublicProfileReadModel,
  RegisterCredentialsCommand,
  ScheduleLinkCommand,
  UpdateLinkCommand,
  UserProfileSummary,
} from '../models/bio-link.model';
import {
  mergeCustomTokensOverBase,
  type CustomTemplateDto,
  type SaveCustomTemplateRequest,
} from '../models/custom-template-api.model';
import { toBioLinkNode } from '../models/links-api.model';
import type {
  ContentBlockDto,
  CreateBlockApiRequest,
  UpdateBlockApiRequest,
} from '../models/blocks-api.model';
import { formatMinorAmount, type PaidPlanCode, type PaymentStatusResponse } from '../models/payment-api.model';
import { isRfc9457ProblemError, localProblem } from '../models/problem-details.model';
import {
  calculateGracePeriodRemainingDays,
  calculateRefundEstimate,
  quotaLimitLabel,
  toAccountQuotaSummary,
  type AccountPlanDto,
  type QuotaUsage,
  type RefundEstimate,
} from '../models/plan.model';
import {
  EMPTY_REAL_PROFILE_BASE,
  toUserProfileSummary,
  type ProfileDto,
  type SocialLinkDto,
} from '../models/profile-api.model';
import { DEFAULT_PUBLIC_USERNAME } from '../models/public-site.model';
import { DEFAULT_TEMPLATE_ID, TemplateId, ThemeTemplate, type TemplateTokens } from '../models/theme-template.model';
import {
  PlanCode,
  PRO_MONTHLY_PRICE_LABEL,
  ProblemDetails,
  QuotaLockContext,
  QuotaLockReason,
  ULTRA_MONTHLY_PRICE_LABEL,
  ViewState,
} from '../models/view-state.model';
import { AnalyticsApiClient } from './analytics-api.client';
import { AuthStateService } from './auth-state.service';
import { BlocksApiClient } from './blocks-api.client';
import { CustomTemplateApiClient } from './custom-template-api.client';
import { LinksApiClient } from './links-api.client';
import { MediaApiClient } from './media-api.client';
import { retryWhileNotReady } from './not-ready-retry';
import { PaymentApiClient } from './payment-api.client';
import { PlanApiClient } from './plan-api.client';
import { ProfileApiClient } from './profile-api.client';
import { ThemeEngineService } from './theme-engine.service';

const QUOTA_LOCKED_STATE: ViewState = 'QUOTA_LOCKED_403';

/** Códigos 403 de cuota/capacidades que los servicios devuelven y la UI traduce a `QUOTA_LOCKED_403`. */
const QUOTA_REASON_BY_CODE: Readonly<Record<string, QuotaLockReason>> = {
  ERR_PROFILE_QUOTA_403: 'PROFILE_LIMIT_REACHED',
  ERR_LINK_QUOTA_403: 'LINK_LIMIT_REACHED',
  ERR_TEMPLATE_QUOTA_403: 'PREMIUM_THEME_REQUIRED',
  ERR_TEMPLATE_SELECTION_REJECTED_403: 'PREMIUM_THEME_REQUIRED',
  ERR_CUSTOM_TEMPLATE_QUOTA_403: 'PREMIUM_THEME_REQUIRED',
  ERR_LINK_SCHEDULE_REJECTED_403: 'SCHEDULED_LINKS_REQUIRED',
  ERR_BRANDING_HIDE_REJECTED_403: 'REMOVE_BRANDING_REQUIRED',
};
const UNEXPECTED_CLIENT_CODE = 'ERR_UNEXPECTED_CLIENT';
const HTTP_INTERNAL_ERROR = 500;
const CHECKOUT_POLL_ATTEMPTS = 12;
const CHECKOUT_POLL_INTERVAL_MS = 500;
const PLAN_FRESH_WINDOW_MS = 2000;
const MOCK_CHECKOUT_PATH = '/dashboard/payments/mock-checkout';

export type ChangeablePlan = PlanCode;

const INITIAL_PROFILE: UserProfileSummary = {
  id: 'prf-valeria-01',
  accountId: 'acc-9b1deb4d',
  username: DEFAULT_PUBLIC_USERNAME,
  displayName: 'Valeria Montes',
  roleTitle: 'Arquitecta Principal de Sistemas Distribuidos',
  bio: 'Diseño infraestructuras resilientes con Java 27, arquitectura hexagonal, RabbitMQ Transactional Outbox y Angular SSR.',
  avatarUrl: '',
  locationLabel: 'Madrid · Sistemas Distribuidos',
  status: 'ACTIVE',
  activeTemplateId: DEFAULT_TEMPLATE_ID,
  hideBranding: false,
  totalViews: 12480,
  totalClicks: 4910,
};

const INITIAL_NODES: readonly BioLinkNode[] = [
  {
    id: 'sec-publications',
    kind: 'SECTION',
    title: 'Publicaciones y talleres verificados',
    position: 1,
    isActive: true,
  },
  {
    id: 'lnk-hexagonal-book',
    kind: 'LINK',
    title: 'Arquitectura Hexagonal en Java 27 y Spring Boot',
    subtitle:
      'Guía práctica de puertos, adaptadores y dominio puro sin anotaciones de infraestructura.',
    targetUrl: 'https://symbiolink.io/go/9b1deb4d',
    redirectSlug: '/go/9b1deb4d',
    actionLabel: 'Leer guía',
    position: 2,
    isActive: true,
    isQuotaLocked: false,
    clicksCount: 1842,
    scheduleLabel: undefined,
  },
  {
    id: 'lnk-outbox-workshop',
    kind: 'LINK',
    title: 'Workshop en Vivo: RabbitMQ Transactional Outbox Pattern',
    subtitle:
      'Sesión técnica sobre entrega garantizada, idempotencia en consumidores y trazabilidad.',
    targetUrl: 'https://symbiolink.io/go/4c21a8f0',
    redirectSlug: '/go/4c21a8f0',
    actionLabel: 'Reservar plaza',
    position: 3,
    isActive: true,
    isQuotaLocked: false,
    clicksCount: 1290,
    scheduleLabel: 'Disponible el 24 nov, 18:00 CET',
  },
  {
    id: 'lnk-django-clean',
    kind: 'LINK',
    title: 'Repositorio: Clean Architecture en Python 3.12 y Django',
    subtitle:
      'Implementación de referencia con dataclasses inmutables, patrón Strategy y tipado estricto.',
    targetUrl: 'https://symbiolink.io/go/7e3b91c2',
    redirectSlug: '/go/7e3b91c2',
    actionLabel: 'Explorar código',
    position: 4,
    isActive: true,
    isQuotaLocked: false,
    clicksCount: 980,
    scheduleLabel: undefined,
  },
  {
    id: 'med-ep42',
    kind: 'MEDIA_EMBED',
    title: 'Episodio 42: Event Sourcing y Consistencia Eventual a Escala',
    episodeLabel: 'Podcast de Ingeniería de Software · Temporada 4',
    durationLabel: '48 min de audio técnico',
    redirectSlug: '/go/ep42-audio',
    position: 5,
    isActive: true,
  },
  {
    id: 'soc-main',
    kind: 'SOCIAL_GROUP',
    title: 'Canales de ingeniería y código abierto',
    position: 6,
    isActive: true,
    channels: [
      {
        platformName: 'GitHub',
        handleLabel: 'github.com/valeria-arch',
        redirectSlug: '/go/gh-valeria',
      },
      {
        platformName: 'LinkedIn',
        handleLabel: 'in/valeria-montes',
        redirectSlug: '/go/li-valeria',
      },
      {
        platformName: 'Conferencias',
        handleLabel: 'Agenda de charlas 2026',
        redirectSlug: '/go/talks-valeria',
      },
    ],
  },
];

function countActiveLinks(nodes: readonly BioLinkNode[]): number {
  return nodes.filter((item) => item.isActive && item.kind !== 'SECTION').length;
}

function withSequentialPositions(nodes: readonly BioLinkNode[]): readonly BioLinkNode[] {
  return nodes.map((item, index) => ({ ...item, position: index + 1 }));
}

function toCreateLinkRequest(command: CreateLinkCommand) {
  const subtitle = command.subtitle.trim();
  const sourceCode = command.sourceCode?.trim();
  const iconKey = command.iconKey?.trim();
  return {
    title: command.title,
    targetUrl: command.targetUrl,
    ...(subtitle.length > 0 ? { subtitle } : {}),
    ...(sourceCode && sourceCode.length > 0 ? { sourceCode } : {}),
    ...(iconKey && iconKey.length > 0 ? { iconKey } : {}),
  };
}

function applyLocalLinkUpdate(item: BioLinkNode, command: UpdateLinkCommand): BioLinkNode {
  if (item.id !== command.id || item.kind !== 'LINK') {
    return item;
  }
  return {
    ...item,
    title: command.title,
    subtitle: command.subtitle,
    targetUrl: command.targetUrl,
    ...(command.sourceCode !== undefined ? { sourceCode: command.sourceCode } : {}),
    ...(command.iconKey !== undefined ? { iconKey: command.iconKey } : {}),
  };
}

@Injectable({ providedIn: 'root' })
export class WorkspaceFacadeService {
  private readonly themeEngine = inject(ThemeEngineService);
  private readonly auth = inject(AuthStateService);
  private readonly planApi = inject(PlanApiClient);
  private readonly profileApi = inject(ProfileApiClient);
  private readonly analyticsApi = inject(AnalyticsApiClient, { optional: true });
  private readonly mediaApi = inject(MediaApiClient);
  private readonly linksApi = inject(LinksApiClient);
  private readonly blocksApi = inject(BlocksApiClient);
  private readonly customTemplateApi = inject(CustomTemplateApiClient);
  private readonly paymentApi = inject(PaymentApiClient);
  private readonly router = inject(Router, { optional: true });
  private linkSequence = 0;
  private pendingPlanRequest: Promise<void> | null = null;
  private lastPlanLoadedAt = 0;
  private lastPlanAccountId: string | null = null;

  readonly viewState = signal<ViewState>('LOADED');
  readonly profiles = signal<readonly UserProfileSummary[]>([INITIAL_PROFILE]);
  readonly activeProfileId = signal<ProfileId>(INITIAL_PROFILE.id);
  readonly nodes = signal<readonly BioLinkNode[]>(INITIAL_NODES);
  readonly quota = signal<AccountQuotaSummary>({
    planCode: 'BASICO',
    usedProfiles: 1,
    maxProfiles: 1,
    usedActiveLinks: countActiveLinks(INITIAL_NODES),
    maxActiveLinks: 5,
    monthlyPriceLabel: '$0.00 / mes',
  });
  readonly quotaLockContext = signal<QuotaLockContext>({
    reason: 'PROFILE_LIMIT_REACHED',
    currentPlan: 'BASICO',
    title: 'Límite de cuota alcanzado en Plan Básico',
    detail: 'Tu suscripción actual permite 1 perfil activo y hasta 5 enlaces públicos simultáneos.',
    currentUsageLabel: '1 de 1 perfiles utilizados · 5 de 5 enlaces activos',
    proBenefitLabel: `El Plan Pro (${PRO_MONTHLY_PRICE_LABEL}) habilita 5 perfiles independientes, enlaces ilimitados y temas exclusivos.`,
  });
  readonly lastProblemDetails = signal<ProblemDetails>({
    type: 'https://errors.symbiolink.io/v1/resource-locked',
    title: 'Account Quota Exceeded',
    status: 403,
    detail: 'Profile or premium template limit reached for current subscription tier.',
    instance: '/api/v1/profiles',
    code: 'ERR_QUOTA_LOCKED_403',
    timestamp: '2026-11-05T19:00:00Z',
    traceId: 'c8a412f1-6782-4fa0-b3e9-74d6f8510a22',
  });

  readonly activeProfile = computed<UserProfileSummary>(() => {
    const found = this.profiles().find((item) => item.id === this.activeProfileId());
    return found !== undefined ? found : INITIAL_PROFILE;
  });

  readonly activeTheme = computed<ThemeTemplate>(() =>
    this.themeEngine.findById(this.activeProfile().activeTemplateId),
  );

  readonly publicReadModel = computed<PublicProfileReadModel>(() => ({
    profile: this.activeProfile(),
    nodes: this.nodes(),
  }));

  readonly accountPlan = signal<AccountPlanDto | undefined>(undefined);
  readonly lastPayment = signal<PaymentStatusResponse | undefined>(undefined);
  readonly loadingLatestPayment = signal<boolean>(false);
  readonly lifecycleActionPending = signal<boolean>(false);
  readonly downgradeCascadeNotice = signal<string | undefined>(undefined);
  readonly socialLinks = signal<readonly SocialLinkDto[]>([]);
  readonly blocks = signal<readonly ContentBlockDto[]>([]);
  readonly customTemplates = signal<readonly CustomTemplateDto[]>([]);
  readonly customTemplatesLoaded = signal<boolean>(false);
  readonly savingCustomTemplate = signal<boolean>(false);
  readonly customTemplateDraftTokens = signal<TemplateTokens | null>(null);
  readonly previewingTemplate = signal<ThemeTemplate | null>(null);
  readonly themeNotice = signal<string | null>(null);
  readonly analyticsDashboard = signal<AnalyticsDashboardDto | undefined>(undefined);
  readonly savingProfileDetails = signal<boolean>(false);
  readonly profileNotice = signal<string | null>(null);
  readonly uploadingAvatar = signal<boolean>(false);
  readonly avatarNotice = signal<string | null>(null);
  readonly savingSocialLinks = signal<boolean>(false);
  readonly socialNotice = signal<string | null>(null);
  readonly savingBlocks = signal<boolean>(false);
  readonly uploadingBlockImage = signal<boolean>(false);
  readonly lastUploadedBlockImageUrl = signal<string | null>(null);
  readonly creatingProfile = signal<boolean>(false);

  readonly clicksByTargetId = computed<Readonly<Record<string, number>>>(() => {
    const map: Record<string, number> = {};
    const dashboard = this.analyticsDashboard();
    if (dashboard) {
      for (const item of dashboard.links) {
        map[item.linkId] = item.totalClicks;
      }
      return map;
    }
    for (const node of this.nodes()) {
      const link = asStandardLink(node);
      if (link) {
        map[link.id] = link.clicksCount;
      }
    }
    return map;
  });

  readonly totalRecordedClicks = computed<number>(() => {
    const dashboard = this.analyticsDashboard();
    if (dashboard) {
      return dashboard.totalClicks;
    }
    return Object.values(this.clicksByTargetId()).reduce((sum, count) => sum + count, 0);
  });

  readonly standardLinkClicks = computed<number>(() => {
    const dashboard = this.analyticsDashboard();
    if (dashboard) {
      return (
        dashboard.standardLinkClicks ??
        dashboard.links
          .filter((item) => item.targetType !== 'SOCIAL')
          .reduce((sum, item) => sum + item.totalClicks, 0)
      );
    }
    return Object.values(this.clicksByTargetId()).reduce((sum, count) => sum + count, 0);
  });

  readonly socialLinkClicks = computed<number>(() => {
    const dashboard = this.analyticsDashboard();
    if (!dashboard) {
      return 0;
    }
    return (
      dashboard.socialLinkClicks ??
      dashboard.links
        .filter((item) => item.targetType === 'SOCIAL')
        .reduce((sum, item) => sum + item.totalClicks, 0)
    );
  });

  readonly topTargetId = computed<string | null>(() => {
    let bestId: string | null = null;
    let bestClicks = 0;
    for (const [id, clicks] of Object.entries(this.clicksByTargetId())) {
      if (clicks > bestClicks) {
        bestClicks = clicks;
        bestId = id;
      }
    }
    return bestId;
  });

  readonly maxCustomTemplatesQuota = computed<number>(() => {
    const quota = this.quota();
    if (quota.maxCustomTemplates !== undefined) {
      return quota.maxCustomTemplates;
    }
    if (quota.planCode === 'ULTRA') {
      return 5;
    }
    return quota.planCode === 'PRO' ? 1 : 0;
  });

  readonly activeCustomTemplate = computed<CustomTemplateDto | undefined>(() => {
    const customId = this.activeProfile().customTemplateId;
    return customId ? this.customTemplates().find((item) => item.id === customId) : undefined;
  });

  readonly effectiveThemeTokens = computed<TemplateTokens>(() => {
    const draft = this.customTemplateDraftTokens();
    if (draft) {
      return draft;
    }
    const baseTokens = this.activeTheme().tokens;
    const activeCustom = this.activeCustomTemplate();
    if (activeCustom) {
      return mergeCustomTokensOverBase(baseTokens, activeCustom.tokens);
    }
    const profileTokens = this.activeProfile().customTokens;
    return profileTokens ? mergeCustomTokensOverBase(baseTokens, profileTokens) : baseTokens;
  });

  readonly isPastDue = computed<boolean>(() => this.accountPlan()?.status === 'PAST_DUE');
  readonly isCancelAtPeriodEnd = computed<boolean>(() => this.accountPlan()?.cancelAtPeriodEnd === true);
  readonly currentPeriodEnd = computed<string | undefined>(
    () => this.accountPlan()?.currentPeriodEnd ?? undefined,
  );
  readonly pastDueDaysRemaining = computed<number | undefined>(() =>
    calculateGracePeriodRemainingDays(this.accountPlan()?.pastDueSince),
  );
  readonly refundEstimate = computed<RefundEstimate | undefined>(() => {
    const payment = this.lastPayment();
    if (!payment || payment.status !== 'SUCCEEDED') {
      return undefined;
    }
    return calculateRefundEstimate(payment.paidAt, payment.amountMinor);
  });

  dismissDowngradeCascadeNotice(): void {
    this.downgradeCascadeNotice.set(undefined);
  }

  selectTemplate(template: ThemeTemplate): void {
    this.themeNotice.set(null);
    if (!this.auth.isAuthenticated()) {
      if (template.isPremium && this.quota().planCode === 'BASICO') {
        this.openQuotaLockForTheme(template);
        return;
      }
      this.applyTemplateId(template.id, template.name);
      return;
    }
    void this.runApiMutation(async () => {
      await firstValueFrom(this.profileApi.selectTemplate(this.activeProfileId(), template.id));
      this.applyTemplateId(template.id, template.name);
    });
  }

  /** Previsualiza un tema sobre LiveDevicePreviewComponent sin mutar perfil ni cuota. */
  previewCatalogTemplate(template: ThemeTemplate): void {
    this.themeNotice.set(null);
    this.previewingTemplate.set(template);
    this.customTemplateDraftTokens.set(template.tokens);
  }

  /** Restaura el tema persistido cancelando cualquier vista previa efímera del catálogo. */
  clearTemplatePreview(): void {
    this.clearEphemeralPreviewState();
  }

  dismissThemeNotice(): void {
    this.themeNotice.set(null);
  }

  dismissProfileNotice(): void {
    this.profileNotice.set(null);
  }

  dismissSocialNotice(): void {
    this.socialNotice.set(null);
  }

  toggleHideBranding(hideBranding: boolean): void {
    if (!this.auth.isAuthenticated()) {
      if (hideBranding && this.quota().planCode === 'BASICO') {
        this.openQuotaLockForBranding();
        return;
      }
      this.applyHideBranding(hideBranding);
      return;
    }
    void this.runApiMutation(async () => {
      await firstValueFrom(this.profileApi.updateBranding(this.activeProfileId(), hideBranding));
      this.applyHideBranding(hideBranding);
    });
  }

  scheduleLinkNode(command: ScheduleLinkCommand): void {
    if (!this.auth.isAuthenticated()) {
      return;
    }
    void this.runApiMutation(async () => {
      const updated = await firstValueFrom(
        this.linksApi.scheduleLink(this.activeProfileId(), command.id, {
          scheduleStart: command.scheduleStart,
          scheduleEnd: command.scheduleEnd,
        }),
      );
      const mapped = toBioLinkNode(updated);
      this.nodes.update((items) => items.map((item) => (item.id === mapped.id ? mapped : item)));
    });
  }

  requestSecondProfileCreation(): boolean {
    const quota = this.quota();
    if (quota.usedProfiles < quota.maxProfiles) {
      return true;
    }
    this.quotaLockContext.set({
      reason: 'PROFILE_LIMIT_REACHED',
      currentPlan: quota.planCode,
      title: `Cuota de perfiles alcanzada (${quota.usedProfiles} / ${quotaLimitLabel(quota.maxProfiles)})`,
      detail:
        'El bloqueo de cuota de ms-profile impide crear más perfiles bajo tu suscripción actual.',
      currentUsageLabel: `${quota.usedProfiles} de ${quotaLimitLabel(quota.maxProfiles)} perfiles activos en esta cuenta`,
      proBenefitLabel:
        'Actualiza al Plan Pro o Plan Ultra para gestionar múltiples perfiles y marcas bajo una sola cuenta.',
    });
    this.viewState.set(QUOTA_LOCKED_STATE);
    return false;
  }

  async createAdditionalProfile(displayName: string, username: string): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      return;
    }
    this.creatingProfile.set(true);
    try {
      const created = await firstValueFrom(
        this.profileApi.createProfile({ displayName: displayName.trim() }),
      );
      const claimed = await firstValueFrom(
        this.profileApi.claimUsername(created.id, { username: username.trim().toLowerCase() }),
      );
      const accountId = this.auth.accountId() ?? EMPTY_REAL_PROFILE_BASE.accountId;
      const summary = toUserProfileSummary(claimed, accountId, EMPTY_REAL_PROFILE_BASE);
      this.profiles.update((list) => [...list, summary]);
      this.activeProfileId.set(summary.id);
      this.quota.update((q) => ({ ...q, usedProfiles: this.profiles().length }));
      await this.loadProfileLinks(summary.id);
      this.viewState.set('LOADED');
    } finally {
      this.creatingProfile.set(false);
    }
  }

  addLinkNode(command: CreateLinkCommand): void {
    if (!this.auth.isAuthenticated()) {
      this.addDemoLinkNode(command);
      return;
    }
    void this.runApiMutation(async () => {
      const created = await firstValueFrom(
        this.linksApi.createLink(this.activeProfileId(), toCreateLinkRequest(command)),
      );
      this.nodes.update((items) => withSequentialPositions([...items, toBioLinkNode(created)]));
      this.recalculateLinkQuota();
      this.viewState.set('LOADED');
    });
  }

  updateLinkNode(command: UpdateLinkCommand): void {
    if (!this.auth.isAuthenticated()) {
      this.nodes.update((items) => items.map((item) => applyLocalLinkUpdate(item, command)));
      return;
    }
    void this.runApiMutation(async () => {
      const updated = await firstValueFrom(
        this.linksApi.updateLink(this.activeProfileId(), command.id, {
          title: command.title,
          subtitle: command.subtitle,
          targetUrl: command.targetUrl,
          ...(command.sourceCode !== undefined ? { sourceCode: command.sourceCode ?? '' } : {}),
          ...(command.iconKey !== undefined ? { iconKey: command.iconKey ?? '' } : {}),
        }),
      );
      const mapped = toBioLinkNode(updated);
      this.nodes.update((items) => items.map((item) => (item.id === mapped.id ? mapped : item)));
    });
  }

  moveNodeUp(nodeId: LinkId): void {
    this.swapNodeByOffset(nodeId, -1);
  }

  moveNodeDown(nodeId: LinkId): void {
    this.swapNodeByOffset(nodeId, 1);
  }

  reorderNodes(sourceId: LinkId, targetId: LinkId): void {
    if (sourceId === targetId) {
      return;
    }
    const previous = this.nodes();
    const current = [...previous];
    const fromIndex = current.findIndex((item) => item.id === sourceId);
    const toIndex = current.findIndex((item) => item.id === targetId);
    if (fromIndex < 0 || toIndex < 0) {
      return;
    }
    const [moved] = current.splice(fromIndex, 1);
    current.splice(toIndex, 0, moved);
    this.persistReorderedNodes(previous, current);
  }

  activateNode(nodeId: LinkId): void {
    if (!this.auth.isAuthenticated()) {
      if (this.hasReachedLinkLimit()) {
        this.openQuotaLockForLinks();
        return;
      }
      this.updateNodeActiveFlag(nodeId, true);
      return;
    }
    void this.runApiMutation(async () => {
      await firstValueFrom(this.linksApi.activateLink(this.activeProfileId(), nodeId));
      this.updateNodeActiveFlag(nodeId, true);
    });
  }

  deactivateNode(nodeId: LinkId): void {
    if (!this.auth.isAuthenticated()) {
      this.updateNodeActiveFlag(nodeId, false);
      return;
    }
    void this.runApiMutation(async () => {
      await firstValueFrom(this.linksApi.deactivateLink(this.activeProfileId(), nodeId));
      this.updateNodeActiveFlag(nodeId, false);
    });
  }

  removeNode(nodeId: LinkId): void {
    if (!this.auth.isAuthenticated()) {
      this.nodes.update((items) => withSequentialPositions(items.filter((item) => item.id !== nodeId)));
      this.recalculateLinkQuota();
      if (this.nodes().length === 0) {
        this.viewState.set('EMPTY');
      }
      return;
    }
    void this.runApiMutation(async () => {
      await firstValueFrom(this.linksApi.deleteLink(this.activeProfileId(), nodeId));
      this.nodes.update((items) => withSequentialPositions(items.filter((item) => item.id !== nodeId)));
      this.recalculateLinkQuota();
    });
  }

  selectProfile(profileId: ProfileId): void {
    // An unsaved design draft belongs to the profile it was made on: never carry it (or its selection) over.
    this.clearEphemeralPreviewState();
    this.themeNotice.set(null);
    this.profileNotice.set(null);
    this.socialNotice.set(null);
    this.activeProfileId.set(profileId);
    if (this.auth.isAuthenticated()) {
      void this.runApiMutation(() => this.loadProfileLinks(profileId));
    }
  }

  /** Traduce un fallo HTTP al estado visual: cuota (403) → modal de upgrade; el resto → banner de error. */
  recordProblem(error: unknown): void {
    const problem = isRfc9457ProblemError(error)
      ? error.problem
      : localProblem(HTTP_INTERNAL_ERROR, UNEXPECTED_CLIENT_CODE, String(error)).problem;
    this.lastProblemDetails.set(problem);
    const reason = problem.status === 403 ? QUOTA_REASON_BY_CODE[problem.code] : undefined;
    if (reason === undefined) {
      this.viewState.set('ERROR');
      return;
    }
    if (reason === 'PREMIUM_THEME_REQUIRED') {
      this.clearEphemeralPreviewState();
    }
    this.quotaLockContext.set(this.quotaContextFor(reason, problem));
    this.viewState.set(QUOTA_LOCKED_STATE);
  }

  async signIn(credentials: LoginCredentialsCommand): Promise<void> {
    await this.auth.login(credentials);
    this.nodes.set([]);
    await this.loadAccountPlan();
    this.viewState.set('LOADED');
  }

  /** Registro → login → perfil → `@username` → plan. Los 409 "aún no listo" posteriores al registro se reintentan. */
  async completeOnboarding(command: RegisterCredentialsCommand): Promise<void> {
    const credentials = { email: command.email, password: command.password };
    await this.auth.register(credentials);
    await this.auth.login(credentials);
    const profile = await this.provisionProfile(command);
    const accountId = this.auth.accountId() ?? EMPTY_REAL_PROFILE_BASE.accountId;
    this.profiles.set([toUserProfileSummary(profile, accountId, EMPTY_REAL_PROFILE_BASE)]);
    this.activeProfileId.set(profile.id);
    this.nodes.set([]);
    const trimmedBio = command.bio?.trim();
    if (trimmedBio) {
      await this.updateProfileDetails({ displayName: command.displayName, bio: trimmedBio });
    }
    if (command.avatarFile) {
      await this.uploadAndApplyAvatar(command.avatarFile);
    }
    await this.loadAccountPlan();
    this.viewState.set('LOADED');
  }

  loadAccountPlan(): Promise<void> {
    this.pendingPlanRequest ??= this.fetchAndApplyAccountPlan().finally(() => {
      this.pendingPlanRequest = null;
    });
    return this.pendingPlanRequest;
  }

  async ensureFreshAccountPlan(): Promise<void> {
    const accountId = this.auth.accountId() ?? null;
    const isSameAccount = this.lastPlanAccountId === accountId;
    const isFresh = Date.now() - this.lastPlanLoadedAt < PLAN_FRESH_WINDOW_MS;
    if (this.accountPlan() !== undefined && isSameAccount && isFresh) {
      return;
    }
    await this.loadAccountPlan();
  }

  private async fetchAndApplyAccountPlan(): Promise<void> {
    const previousTier = this.accountPlan()?.tier;
    const plan = await retryWhileNotReady(() => firstValueFrom(this.planApi.getMyPlan()));
    this.accountPlan.set(plan);
    this.lastPlanLoadedAt = Date.now();
    this.lastPlanAccountId = this.auth.accountId() ?? null;
    this.quota.set(toAccountQuotaSummary(plan, this.currentUsage()));
    if (previousTier !== undefined && previousTier !== 'BASICO' && plan.tier === 'BASICO') {
      this.downgradeCascadeNotice.set(
        'Tu cuenta bajó al Plan Básico. Se restauró la marca visible, el tema minimal, se limpiaron las programaciones y permanecen activos hasta 5 enlaces por orden.',
      );
    }
  }

  /** Al abrir el estudio: carga plan, perfiles y enlaces reales desde el backend (nunca datos demo). */
  async syncAccountPlan(): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      return;
    }
    this.nodes.set([]);
    this.viewState.set('LOADING');
    await Promise.all([this.ensureFreshAccountPlan(), this.loadWorkspaceProfilesAndLinks()]);
    this.viewState.set('LOADED');
  }

  async ensureLatestPaidPaymentLoaded(): Promise<void> {
    if (!this.auth.isAuthenticated() || this.quota().planCode === 'BASICO') {
      return;
    }
    if (this.lastPayment()?.status === 'SUCCEEDED') {
      return;
    }
    this.loadingLatestPayment.set(true);
    try {
      const payment = await firstValueFrom(this.paymentApi.getLatestSucceededPayment());
      this.lastPayment.set(payment);
    } catch (error) {
      if (!isRfc9457ProblemError(error) || error.problem.status !== 404) {
        throw error;
      }
    } finally {
      this.loadingLatestPayment.set(false);
    }
  }

  async cancelSubscriptionAtPeriodEnd(): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      return;
    }
    this.lifecycleActionPending.set(true);
    try {
      const plan = await firstValueFrom(this.planApi.cancel());
      this.accountPlan.set(plan);
      this.lastPlanLoadedAt = Date.now();
      this.quota.set(toAccountQuotaSummary(plan, this.currentUsage()));
    } finally {
      this.lifecycleActionPending.set(false);
    }
  }

  async requestPaymentRefund(): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      return;
    }
    this.lastPlanLoadedAt = 0;
    this.lifecycleActionPending.set(true);
    try {
      await this.ensureLatestPaidPaymentLoaded();
      const target = this.lastPayment();
      if (!target || target.status !== 'SUCCEEDED') {
        return;
      }
      const refunded = await firstValueFrom(this.paymentApi.refund(target.paymentId));
      this.lastPayment.set(refunded);
      await this.waitUntilPlanApplied('BASICO');
      await this.waitUntilProfileCascadeApplied();
      this.recordRefundCascadeNotice(refunded);
    } finally {
      this.lifecycleActionPending.set(false);
    }
  }

  async changePlan(target: ChangeablePlan): Promise<void> {
    if (target === 'BASICO') {
      const plan = await firstValueFrom(this.planApi.downgrade());
      this.accountPlan.set(plan);
      this.lastPlanLoadedAt = Date.now();
      this.quota.set(toAccountQuotaSummary(plan, this.currentUsage()));
      this.viewState.set('LOADED');
      return;
    }
    await this.startCheckout(target);
  }

  /** PAST_DUE: paga el mes siguiente del plan actual con el checkout normal; en BASICO no hay nada que renovar. */
  async renewCurrentPlan(): Promise<void> {
    const tier = this.accountPlan()?.tier;
    if (tier === 'PRO' || tier === 'ULTRA') {
      await this.startCheckout(tier);
    }
  }

  async startCheckout(planCode: PaidPlanCode): Promise<void> {
    const checkout = await firstValueFrom(
      this.paymentApi.createCheckoutSession({
        planCode,
        billingPeriod: 'MONTHLY',
        idempotencyKey: crypto.randomUUID(),
      }),
    );
    await this.navigateToCheckout(checkout.checkoutUrl);
  }

  async reconcileAfterCheckoutReturn(paymentId: string): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      return;
    }
    this.lastPlanLoadedAt = 0;
    const status = await this.pollPaymentUntilFinalized(paymentId);
    this.lastPayment.set(status);
    await this.syncAccountPlan();
    if (status.status === 'SUCCEEDED') {
      await this.waitUntilPlanApplied(status.planCode);
      return;
    }
    if (status.status === 'FAILED') {
      this.lastProblemDetails.set(
        localProblem(402, 'ERR_PAYMENT_FAILED_402', 'El pago fue rechazado. Puedes reintentar desde tu estudio.').problem,
      );
      this.viewState.set('ERROR');
    }
  }

  async signOut(): Promise<void> {
    await this.auth.logout();
    this.pendingPlanRequest = null;
    this.lastPlanLoadedAt = 0;
    this.lastPlanAccountId = null;
    this.accountPlan.set(undefined);
    this.lastPayment.set(undefined);
    this.downgradeCascadeNotice.set(undefined);
    this.socialLinks.set([]);
    this.blocks.set([]);
    this.customTemplates.set([]);
    this.customTemplatesLoaded.set(false);
    this.clearEphemeralPreviewState();
    this.themeNotice.set(null);
    this.profileNotice.set(null);
    this.socialNotice.set(null);
    this.analyticsDashboard.set(undefined);
    this.lastUploadedBlockImageUrl.set(null);
    this.avatarNotice.set(null);
    this.profiles.set([INITIAL_PROFILE]);
    this.activeProfileId.set(INITIAL_PROFILE.id);
    this.nodes.set(INITIAL_NODES);
    this.recalculateLinkQuota();
  }

  async loadSocialLinks(profileId: ProfileId): Promise<void> {
    if (!this.auth.isAuthenticated() || !profileId) {
      return;
    }
    try {
      const response = await firstValueFrom(this.profileApi.getSocialLinks(profileId));
      this.socialLinks.set(response.socialLinks);
    } catch (error) {
      this.recordProblem(error);
    }
  }

  async loadBlocks(profileId: ProfileId): Promise<void> {
    if (!this.auth.isAuthenticated() || !profileId) {
      return;
    }
    try {
      const list = await firstValueFrom(this.blocksApi.listBlocks(profileId));
      this.blocks.set(list);
    } catch (error) {
      this.recordProblem(error);
    }
  }

  async createContentBlock(request: CreateBlockApiRequest): Promise<void> {
    const profileId = this.activeProfileId();
    if (!this.auth.isAuthenticated()) {
      return;
    }
    this.savingBlocks.set(true);
    try {
      const created = await firstValueFrom(this.blocksApi.createBlock(profileId, request));
      this.blocks.update((list) => [...list, created].sort((a, b) => a.sortOrder - b.sortOrder));
      this.lastUploadedBlockImageUrl.set(null);
    } catch (error) {
      this.recordProblem(error);
    } finally {
      this.savingBlocks.set(false);
    }
  }

  async updateContentBlock(blockId: string, request: UpdateBlockApiRequest): Promise<void> {
    const profileId = this.activeProfileId();
    if (!this.auth.isAuthenticated()) {
      return;
    }
    this.savingBlocks.set(true);
    try {
      const updated = await firstValueFrom(this.blocksApi.updateBlock(profileId, blockId, request));
      this.blocks.update((list) => list.map((b) => (b.id === updated.id ? updated : b)));
    } catch (error) {
      this.recordProblem(error);
    } finally {
      this.savingBlocks.set(false);
    }
  }

  async deleteContentBlock(blockId: string): Promise<void> {
    const profileId = this.activeProfileId();
    if (!this.auth.isAuthenticated()) {
      return;
    }
    this.savingBlocks.set(true);
    try {
      await firstValueFrom(this.blocksApi.deleteBlock(profileId, blockId));
      this.blocks.update((list) => list.filter((b) => b.id !== blockId));
    } catch (error) {
      this.recordProblem(error);
    } finally {
      this.savingBlocks.set(false);
    }
  }

  async reorderContentBlocks(blockIds: readonly string[]): Promise<void> {
    const profileId = this.activeProfileId();
    if (!this.auth.isAuthenticated()) {
      return;
    }
    this.savingBlocks.set(true);
    try {
      const reordered = await firstValueFrom(this.blocksApi.reorderBlocks(profileId, blockIds));
      this.blocks.set(reordered);
    } catch (error) {
      this.recordProblem(error);
    } finally {
      this.savingBlocks.set(false);
    }
  }

  async uploadBlockImage(file: File): Promise<void> {
    const profileId = this.activeProfileId();
    if (!this.auth.isAuthenticated() || !profileId) {
      return;
    }
    this.uploadingBlockImage.set(true);
    try {
      const uploaded = await firstValueFrom(this.mediaApi.uploadImage(profileId, file, 'block_image'));
      this.lastUploadedBlockImageUrl.set(uploaded.publicUrl);
    } catch (error) {
      this.recordProblem(error);
    } finally {
      this.uploadingBlockImage.set(false);
    }
  }

  async updateProfileDetails(payload: { readonly displayName: string; readonly bio: string }): Promise<void> {
    const profileId = this.activeProfileId();
    this.profileNotice.set(null);
    if (!this.auth.isAuthenticated()) {
      this.profiles.update((list) =>
        list.map((item) =>
          item.id === profileId ? { ...item, displayName: payload.displayName, bio: payload.bio } : item,
        ),
      );
      this.profileNotice.set('Perfil guardado correctamente.');
      return;
    }
    this.savingProfileDetails.set(true);
    try {
      const updated = await firstValueFrom(
        this.profileApi.updateDetails(profileId, {
          displayName: payload.displayName,
          bio: payload.bio,
        }),
      );
      this.mergeUpdatedProfileDto(updated);
      this.profileNotice.set('Perfil guardado correctamente.');
    } catch (error) {
      this.recordProblem(error);
    } finally {
      this.savingProfileDetails.set(false);
    }
  }

  async uploadAndApplyAvatar(file: File): Promise<void> {
    const profileId = this.activeProfileId();
    if (!this.auth.isAuthenticated()) {
      this.avatarNotice.set('Avatar actualizado en modo local.');
      return;
    }
    this.uploadingAvatar.set(true);
    this.avatarNotice.set(null);
    try {
      const uploaded = await firstValueFrom(this.mediaApi.uploadImage(profileId, file, 'avatar'));
      const updated = await firstValueFrom(
        this.profileApi.updateAvatar(profileId, { avatarUrl: uploaded.publicUrl }),
      );
      this.mergeUpdatedProfileDto(updated);
      this.avatarNotice.set(
        uploaded.deduplicated
          ? 'Imagen WebP deduplicada (SHA-256) y aplicada al perfil.'
          : 'Avatar convertido a WebP en MinIO y aplicado al perfil.',
      );
    } catch (error) {
      this.recordProblem(error);
    } finally {
      this.uploadingAvatar.set(false);
    }
  }

  async removeAvatar(): Promise<void> {
    const profileId = this.activeProfileId();
    if (!this.auth.isAuthenticated()) {
      this.profiles.update((list) =>
        list.map((item) =>
          item.id === profileId ? { ...item, avatarUrl: EMPTY_REAL_PROFILE_BASE.avatarUrl } : item,
        ),
      );
      this.avatarNotice.set('Avatar restaurado al predeterminado.');
      return;
    }
    this.uploadingAvatar.set(true);
    this.avatarNotice.set(null);
    try {
      const updated = await firstValueFrom(
        this.profileApi.updateAvatar(profileId, { avatarUrl: null }),
      );
      this.mergeUpdatedProfileDto({ ...updated, avatarUrl: EMPTY_REAL_PROFILE_BASE.avatarUrl });
      this.avatarNotice.set('Avatar restaurado al predeterminado.');
    } catch (error) {
      this.recordProblem(error);
    } finally {
      this.uploadingAvatar.set(false);
    }
  }

  async saveSocialLinks(links: readonly SocialLinkDto[]): Promise<void> {
    const profileId = this.activeProfileId();
    this.socialNotice.set(null);
    if (!this.auth.isAuthenticated()) {
      this.socialLinks.set([...links]);
      this.socialNotice.set('Redes sociales guardadas.');
      return;
    }
    this.savingSocialLinks.set(true);
    try {
      const res = await firstValueFrom(this.profileApi.replaceSocialLinks(profileId, links));
      this.socialLinks.set(res.socialLinks);
      this.socialNotice.set('Redes sociales guardadas.');
    } catch (error) {
      this.recordProblem(error);
    } finally {
      this.savingSocialLinks.set(false);
    }
  }

  async ensureCustomTemplatesLoaded(): Promise<void> {
    if (!this.auth.isAuthenticated() || this.customTemplatesLoaded()) {
      return;
    }
    await this.loadCustomTemplatesSilently();
  }

  previewCustomTokens(tokens: TemplateTokens | null): void {
    if (tokens !== null && this.maxCustomTemplatesQuota() === 0) {
      return;
    }
    this.previewingTemplate.set(null);
    this.customTemplateDraftTokens.set(tokens);
  }

  async saveAndApplyCustomTemplate(input: {
    readonly id?: string;
    readonly name: string;
    readonly baseTemplateId: string;
    readonly tokens: TemplateTokens;
  }): Promise<CustomTemplateDto | undefined> {
    const quotaLimit = this.maxCustomTemplatesQuota();
    if (quotaLimit === 0) {
      this.openQuotaLockForCustomTemplates();
      return undefined;
    }
    const request: SaveCustomTemplateRequest = {
      name: input.name.trim(),
      baseTemplateId: input.baseTemplateId,
      tokens: input.tokens,
    };
    if (!this.auth.isAuthenticated()) {
      this.applyLocalCustomTemplate(input.id, request);
      return this.activeCustomTemplate();
    }
    return this.persistAndAssignCustomTemplate(input.id, request);
  }

  async applyCustomTemplate(customTemplateId: string): Promise<void> {
    const found = this.customTemplates().find((item) => item.id === customTemplateId);
    if (!this.auth.isAuthenticated()) {
      this.profiles.update((list) =>
        list.map((p) =>
          p.id === this.activeProfileId()
            ? { ...p, customTemplateId, customTokens: found?.tokens ?? p.customTokens ?? null }
            : p,
        ),
      );
      this.customTemplateDraftTokens.set(null);
      return;
    }
    await this.runApiMutation(async () => {
      const updated = await firstValueFrom(
        this.profileApi.assignCustomTemplate(this.activeProfileId(), customTemplateId),
      );
      this.customTemplateDraftTokens.set(null);
      this.mergeUpdatedProfileDto(updated);
      this.attachCustomTokensLocally(updated.id, found?.tokens ?? null);
    });
  }

  async resetToBaseTemplate(): Promise<void> {
    this.customTemplateDraftTokens.set(null);
    if (!this.auth.isAuthenticated()) {
      this.attachCustomTokensLocally(this.activeProfileId(), null, null);
      return;
    }
    await this.runApiMutation(async () => {
      const updated = await firstValueFrom(
        this.profileApi.assignCustomTemplate(this.activeProfileId(), null),
      );
      this.mergeUpdatedProfileDto(updated);
      this.attachCustomTokensLocally(updated.id, null, null);
    });
  }

  async deleteCustomTemplate(customTemplateId: string): Promise<void> {
    if (!this.auth.isAuthenticated()) {
      this.customTemplates.update((items) => items.filter((item) => item.id !== customTemplateId));
      this.clearDetachedCustomTemplate(customTemplateId);
      return;
    }
    this.savingCustomTemplate.set(true);
    try {
      await firstValueFrom(this.customTemplateApi.delete(customTemplateId));
      this.customTemplates.update((items) => items.filter((item) => item.id !== customTemplateId));
      this.clearDetachedCustomTemplate(customTemplateId);
    } catch (error) {
      this.recordProblem(error);
    } finally {
      this.savingCustomTemplate.set(false);
    }
  }

  duplicateLinkNode(nodeId: LinkId): void {
    const target = this.nodes().find((item) => item.id === nodeId);
    const link = target ? asStandardLink(target) : undefined;
    if (!link) {
      return;
    }
    this.addLinkNode({
      title: `${link.title} (copia)`,
      subtitle: link.subtitle,
      targetUrl: link.targetUrl,
      ...(link.sourceCode !== undefined ? { sourceCode: link.sourceCode } : {}),
      ...(link.iconKey !== undefined ? { iconKey: link.iconKey } : {}),
    });
  }

  private mergeUpdatedProfileDto(dto: ProfileDto): void {
    const accountId = this.auth.accountId() ?? EMPTY_REAL_PROFILE_BASE.accountId;
    this.profiles.update((list) =>
      list.map((item) => (item.id === dto.id ? toUserProfileSummary(dto, accountId, item) : item)),
    );
  }

  restoreDefaultNodes(): void {
    if (this.auth.isAuthenticated()) {
      void this.runApiMutation(async () => {
        await this.loadProfileLinks(this.activeProfileId());
        this.viewState.set('LOADED');
      });
      return;
    }
    this.nodes.set(INITIAL_NODES);
    this.recalculateLinkQuota();
    this.viewState.set('LOADED');
  }

  private async provisionProfile(command: RegisterCredentialsCommand): Promise<ProfileDto> {
    const created = await retryWhileNotReady(() =>
      firstValueFrom(this.profileApi.createProfile({ displayName: command.displayName })),
    );
    return firstValueFrom(this.profileApi.claimUsername(created.id, { username: command.username }));
  }

  private currentUsage(): QuotaUsage {
    return { usedProfiles: this.profiles().length, usedActiveLinks: countActiveLinks(this.nodes()) };
  }

  private quotaContextFor(reason: QuotaLockReason, problem: ProblemDetails): QuotaLockContext {
    const quota = this.quota();
    const proBenefitLabel =
      quota.planCode === 'PRO'
        ? `El Plan Ultra (${ULTRA_MONTHLY_PRICE_LABEL}) habilita hasta 5 diseños personalizables tipo Canva y plantillas premium ilimitadas.`
        : `El Plan Pro (${PRO_MONTHLY_PRICE_LABEL}) amplía los límites de perfiles, enlaces y temas exclusivos.`;
    return {
      reason,
      currentPlan: quota.planCode,
      title: problem.title,
      detail: problem.detail,
      currentUsageLabel: `${quota.usedProfiles} de ${quotaLimitLabel(quota.maxProfiles)} perfiles · ${quota.usedActiveLinks} de ${quotaLimitLabel(quota.maxActiveLinks)} enlaces activos`,
      proBenefitLabel,
    };
  }

  private buildLinkNode(command: CreateLinkCommand, position: number): BioLinkNode {
    this.linkSequence += 1;
    return {
      id: `lnk-${this.linkSequence}`,
      kind: 'LINK',
      title: command.title,
      subtitle: command.subtitle,
      targetUrl: command.targetUrl,
      redirectSlug: `/go/node-${this.linkSequence}`,
      actionLabel: 'Abrir recurso',
      position,
      isActive: true,
      isQuotaLocked: false,
      clicksCount: 0,
      scheduleLabel: undefined,
    };
  }

  private clearEphemeralPreviewState(): void {
    this.customTemplateDraftTokens.set(null);
    this.previewingTemplate.set(null);
  }

  private applyTemplateId(templateId: TemplateId, templateName?: string): void {
    this.clearEphemeralPreviewState();
    this.profiles.update((list) =>
      list.map((item) =>
        item.id === this.activeProfileId()
          ? { ...item, activeTemplateId: templateId, customTemplateId: null, customTokens: null }
          : item,
      ),
    );
    this.themeNotice.set(templateName ? `Tema "${templateName}" aplicado.` : 'Tema aplicado.');
    this.viewState.set('LOADED');
  }

  private applyHideBranding(hideBranding: boolean): void {
    this.profiles.update((list) =>
      list.map((item) => (item.id === this.activeProfileId() ? { ...item, hideBranding } : item)),
    );
    this.viewState.set('LOADED');
  }

  private async navigateToCheckout(checkoutUrl: string): Promise<void> {
    const parsed = new URL(checkoutUrl, 'http://localhost');
    if (parsed.pathname === MOCK_CHECKOUT_PATH && this.router) {
      await this.router.navigateByUrl(`${parsed.pathname}${parsed.search}`);
      return;
    }
    if (typeof window !== 'undefined' && typeof window.location?.assign === 'function') {
      window.location.assign(checkoutUrl);
    }
  }

  private async pollPaymentUntilFinalized(paymentId: string): Promise<PaymentStatusResponse> {
    let latest = await firstValueFrom(this.paymentApi.getPayment(paymentId));
    for (let attempt = 1; attempt < CHECKOUT_POLL_ATTEMPTS && latest.status === 'PENDING'; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, CHECKOUT_POLL_INTERVAL_MS));
      latest = await firstValueFrom(this.paymentApi.getPayment(paymentId));
    }
    return latest;
  }

  private async waitUntilPlanApplied(expectedTier: PlanCode): Promise<void> {
    for (let attempt = 1; attempt < CHECKOUT_POLL_ATTEMPTS && this.quota().planCode !== expectedTier; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, CHECKOUT_POLL_INTERVAL_MS));
      await this.loadAccountPlan();
    }
  }

  private async waitUntilProfileCascadeApplied(): Promise<void> {
    await this.loadWorkspaceProfilesAndLinks();
    for (let attempt = 1; attempt < CHECKOUT_POLL_ATTEMPTS && this.activeProfile().hideBranding; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, CHECKOUT_POLL_INTERVAL_MS));
      await this.loadWorkspaceProfilesAndLinks();
    }
  }

  private recordRefundCascadeNotice(refunded: PaymentStatusResponse): void {
    const refundedMinor = refunded.refundedAmountMinor ?? refunded.amountMinor;
    const formatted = formatMinorAmount(refundedMinor, refunded.currency);
    this.downgradeCascadeNotice.set(
      `Devolución confirmada (${formatted}). Regresaste al Plan Básico: marca visible, tema minimal, sin programaciones y hasta 5 enlaces activos por orden.`,
    );
  }

  private openQuotaLockForBranding(): void {
    this.quotaLockContext.set({
      reason: 'REMOVE_BRANDING_REQUIRED',
      currentPlan: this.quota().planCode,
      title: 'Ocultar la marca requiere Plan Pro o Plan Ultra',
      detail: 'Solo las cuentas con suscripción PRO o ULTRA pueden ocultar el pie de SymbioLink.',
      currentUsageLabel: `Suscripción activa: Plan Básico · Plan Ultra desde ${ULTRA_MONTHLY_PRICE_LABEL}`,
      proBenefitLabel: `Activa Plan Pro (${PRO_MONTHLY_PRICE_LABEL}) o Plan Ultra (${ULTRA_MONTHLY_PRICE_LABEL}) en checkout mensual.`,
    });
    this.viewState.set(QUOTA_LOCKED_STATE);
  }

  private openQuotaLockForTheme(template: ThemeTemplate): void {
    this.clearEphemeralPreviewState();
    this.quotaLockContext.set({
      reason: 'PREMIUM_THEME_REQUIRED',
      currentPlan: this.quota().planCode,
      title: `El tema ${template.name} requiere Plan Pro`,
      detail: `Los temas de categoría ${template.category} incluyen tokens avanzados exclusivos de la suscripción Pro.`,
      currentUsageLabel: 'Suscripción activa: Plan Básico ($0.00)',
      proBenefitLabel:
        'Desbloquea todos los temas premium del catálogo, tipografías editoriales y hasta 5 perfiles.',
    });
    this.viewState.set(QUOTA_LOCKED_STATE);
  }

  private openQuotaLockForLinks(): void {
    this.quotaLockContext.set({
      reason: 'LINK_LIMIT_REACHED',
      currentPlan: this.quota().planCode,
      title: 'Límite de 5 enlaces activos alcanzado',
      detail: 'Has alcanzado el tope de enlaces simultáneos permitidos en el Plan Básico.',
      currentUsageLabel: `${this.quota().usedActiveLinks} de ${this.quota().maxActiveLinks} enlaces activos`,
      proBenefitLabel:
        'Actualiza a Plan Pro para publicar enlaces y secciones sin límite de cuota.',
    });
    this.viewState.set(QUOTA_LOCKED_STATE);
  }

  private swapNodeByOffset(nodeId: LinkId, offset: -1 | 1): void {
    const previous = this.nodes();
    const current = [...previous];
    const index = current.findIndex((item) => item.id === nodeId);
    const targetIndex = index + offset;
    if (index < 0 || targetIndex < 0 || targetIndex >= current.length) {
      return;
    }
    const temp = current[index];
    current[index] = current[targetIndex];
    current[targetIndex] = temp;
    this.persistReorderedNodes(previous, current);
  }

  private persistReorderedNodes(
    previous: readonly BioLinkNode[],
    reordered: readonly BioLinkNode[],
  ): void {
    this.nodes.set(withSequentialPositions(reordered));
    if (!this.auth.isAuthenticated()) {
      return;
    }
    const linkIds = reordered.map((item) => item.id);
    void this.runApiMutation(async () => {
      try {
        await firstValueFrom(this.linksApi.reorderLinks(this.activeProfileId(), { linkIds }));
      } catch (error) {
        this.nodes.set(previous);
        throw error;
      }
    });
  }

  private addDemoLinkNode(command: CreateLinkCommand): void {
    if (this.hasReachedLinkLimit()) {
      this.openQuotaLockForLinks();
      return;
    }
    this.nodes.update((items) => [...items, this.buildLinkNode(command, items.length + 1)]);
    this.recalculateLinkQuota();
  }

  private async loadWorkspaceProfilesAndLinks(): Promise<void> {
    const dtos = await firstValueFrom(this.profileApi.listProfiles());
    const accountId = this.auth.accountId() ?? EMPTY_REAL_PROFILE_BASE.accountId;
    if (dtos.length === 0) {
      this.profiles.set([{ ...EMPTY_REAL_PROFILE_BASE, accountId }]);
      this.nodes.set([]);
      this.recalculateLinkQuota();
      return;
    }
    const mapped = dtos.map((dto) => toUserProfileSummary(dto, accountId, EMPTY_REAL_PROFILE_BASE));
    const currentId = this.activeProfileId();
    const target = mapped.find((item) => item.id === currentId)?.id ?? mapped[0].id;
    this.profiles.set(mapped);
    this.activeProfileId.set(target);
    this.quota.update((q) => ({ ...q, usedProfiles: mapped.length }));
    await this.loadProfileLinks(target);
    if (this.activeProfile().customTemplateId) {
      await this.loadCustomTemplatesSilently();
    }
  }

  private async loadCustomTemplatesSilently(): Promise<void> {
    try {
      const list = await firstValueFrom(this.customTemplateApi.listOwned());
      this.customTemplates.set(list);
      this.customTemplatesLoaded.set(true);
    } catch {
      this.customTemplates.set([]);
    }
  }

  private async persistAndAssignCustomTemplate(
    existingId: string | undefined,
    request: SaveCustomTemplateRequest,
  ): Promise<CustomTemplateDto | undefined> {
    this.savingCustomTemplate.set(true);
    try {
      const saved = existingId
        ? await firstValueFrom(this.customTemplateApi.update(existingId, request))
        : await firstValueFrom(this.customTemplateApi.create(request));
      this.upsertCustomTemplateLocal(saved);
      const updated = await firstValueFrom(
        this.profileApi.assignCustomTemplate(this.activeProfileId(), saved.id),
      );
      this.customTemplateDraftTokens.set(null);
      this.mergeUpdatedProfileDto(updated);
      this.attachCustomTokensLocally(updated.id, saved.tokens, saved.id);
      return saved;
    } catch (error) {
      this.recordProblem(error);
      return undefined;
    } finally {
      this.savingCustomTemplate.set(false);
    }
  }

  private applyLocalCustomTemplate(
    existingId: string | undefined,
    request: SaveCustomTemplateRequest,
  ): void {
    const id = existingId ?? `custom-local-${this.customTemplates().length + 1}`;
    const now = new Date().toISOString();
    const dto: CustomTemplateDto = {
      id,
      accountId: this.activeProfile().accountId,
      name: request.name,
      baseTemplateId: request.baseTemplateId,
      tokens: request.tokens,
      active: true,
      createdAt: now,
      updatedAt: now,
    };
    this.upsertCustomTemplateLocal(dto);
    this.customTemplateDraftTokens.set(null);
    this.attachCustomTokensLocally(this.activeProfileId(), dto.tokens, dto.id);
  }

  private upsertCustomTemplateLocal(dto: CustomTemplateDto): void {
    this.customTemplates.update((items) => {
      const exists = items.some((item) => item.id === dto.id);
      return exists ? items.map((item) => (item.id === dto.id ? dto : item)) : [dto, ...items];
    });
    this.customTemplatesLoaded.set(true);
  }

  private attachCustomTokensLocally(
    profileId: string,
    tokens: TemplateTokens | null,
    customTemplateId?: string | null,
  ): void {
    this.profiles.update((list) =>
      list.map((p) =>
        p.id === profileId
          ? {
              ...p,
              ...(customTemplateId !== undefined ? { customTemplateId } : {}),
              customTokens: tokens,
            }
          : p,
      ),
    );
  }

  private clearDetachedCustomTemplate(customTemplateId: string): void {
    this.profiles.update((list) =>
      list.map((p) =>
        p.customTemplateId === customTemplateId
          ? { ...p, customTemplateId: null, customTokens: null }
          : p,
      ),
    );
  }

  private openQuotaLockForCustomTemplates(): void {
    this.quotaLockContext.set({
      reason: 'PREMIUM_THEME_REQUIRED',
      currentPlan: this.quota().planCode,
      title: 'El Estudio de Diseño Personalizado requiere Plan Pro o Plan Ultra',
      detail:
        'Guardar diseños personalizados en la nube permite 1 plantilla en Plan Pro y 5 plantillas en Plan Ultra.',
      currentUsageLabel: `Límite actual: ${this.maxCustomTemplatesQuota()} diseños personalizados`,
      proBenefitLabel: `Activa Plan Pro (${PRO_MONTHLY_PRICE_LABEL}) o Plan Ultra (${ULTRA_MONTHLY_PRICE_LABEL}).`,
    });
    this.viewState.set(QUOTA_LOCKED_STATE);
  }

  private async loadProfileLinks(profileId: ProfileId): Promise<void> {
    const dtos = await firstValueFrom(this.linksApi.listLinks(profileId));
    this.nodes.set(dtos.map((dto) => toBioLinkNode(dto)));
    this.recalculateLinkQuota();
    await Promise.all([
      this.loadSocialLinksSilently(profileId),
      this.loadBlocksSilently(profileId),
      this.loadProfileAnalyticsSilently(profileId),
    ]);
  }

  private async loadProfileAnalyticsSilently(profileId: ProfileId): Promise<void> {
    if (!this.analyticsApi) {
      return;
    }
    try {
      const dashboard = await firstValueFrom(this.analyticsApi.getDashboard(profileId));
      this.analyticsDashboard.set(dashboard);
      const clicksById = new Map(dashboard.links.map((item) => [item.linkId, item.totalClicks]));
      this.nodes.update((items) =>
        items.map((item) =>
          item.kind === 'LINK'
            ? { ...item, clicksCount: clicksById.get(item.id) ?? item.clicksCount }
            : item,
        ),
      );
    } catch {
      this.analyticsDashboard.set(undefined);
    }
  }

  private async loadSocialLinksSilently(profileId: ProfileId): Promise<void> {
    try {
      const response = await firstValueFrom(this.profileApi.getSocialLinks(profileId));
      this.socialLinks.set(response.socialLinks);
    } catch {
      this.socialLinks.set([]);
    }
  }

  private async loadBlocksSilently(profileId: ProfileId): Promise<void> {
    try {
      const blocks = await firstValueFrom(this.blocksApi.listBlocks(profileId));
      this.blocks.set(blocks);
    } catch {
      this.blocks.set([]);
    }
  }

  private async runApiMutation(action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.recordProblem(error);
    }
  }

  private updateNodeActiveFlag(nodeId: LinkId, nextActive: boolean): void {
    this.nodes.update((items) =>
      items.map((item) => (item.id === nodeId ? { ...item, isActive: nextActive } : item)),
    );
    this.recalculateLinkQuota();
  }

  private hasReachedLinkLimit(): boolean {
    return this.quota().usedActiveLinks >= this.quota().maxActiveLinks;
  }

  private recalculateLinkQuota(): void {
    const activeCount = countActiveLinks(this.nodes());
    this.quota.update((q) => ({ ...q, usedActiveLinks: activeCount }));
  }
}
