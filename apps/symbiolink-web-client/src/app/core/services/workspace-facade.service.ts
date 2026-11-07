import { computed, inject, Injectable, signal } from '@angular/core';
import {
  AccountQuotaSummary,
  BioLinkNode,
  CreateLinkCommand,
  LinkId,
  ProfileId,
  PublicProfileReadModel,
  RegisterCredentialsCommand,
  UserProfileSummary,
} from '../models/bio-link.model';
import { DEFAULT_PUBLIC_USERNAME } from '../models/public-site.model';
import { DEFAULT_TEMPLATE_ID, TemplateId, ThemeTemplate } from '../models/theme-template.model';
import {
  PRO_MONTHLY_PRICE_LABEL,
  ProblemDetails,
  QuotaLockContext,
  ViewState,
} from '../models/view-state.model';
import { ThemeEngineService } from './theme-engine.service';

const QUOTA_LOCKED_STATE: ViewState = 'QUOTA_LOCKED_403';

const INITIAL_PROFILE: UserProfileSummary = {
  id: 'prf-valeria-01',
  accountId: 'acc-9b1deb4d',
  username: DEFAULT_PUBLIC_USERNAME,
  displayName: 'Valeria Montes',
  roleTitle: 'Arquitecta Principal de Sistemas Distribuidos',
  bio: 'Diseño infraestructuras resilientes con Java 27, arquitectura hexagonal, RabbitMQ Transactional Outbox y Angular SSR.',
  avatarUrl: '/assets/valeria-portrait.svg',
  locationLabel: 'Madrid · Sistemas Distribuidos',
  status: 'ACTIVE',
  activeTemplateId: DEFAULT_TEMPLATE_ID,
  totalViews: 12480,
  totalClicks: 4910,
};

const SUSPENDED_PROFILE: UserProfileSummary = {
  id: 'prf-suspended-99',
  accountId: 'acc-suspended',
  username: 'spam-account',
  displayName: 'Cuenta Suspendida',
  roleTitle: 'Perfil moderado',
  bio: 'Este perfil ha sido desactivado por incumplimiento de las políticas de seguridad.',
  avatarUrl: '/assets/valeria-portrait.svg',
  locationLabel: 'No disponible',
  status: 'SUSPENDED',
  activeTemplateId: 'minimal',
  totalViews: 0,
  totalClicks: 0,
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

@Injectable({ providedIn: 'root' })
export class WorkspaceFacadeService {
  private readonly themeEngine = inject(ThemeEngineService);
  private linkSequence = 0;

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

  selectTemplate(template: ThemeTemplate): void {
    if (template.isPremium && this.quota().planCode === 'BASICO') {
      this.openQuotaLockForTheme(template);
      return;
    }
    this.applyTemplateId(template.id);
  }

  requestSecondProfileCreation(): void {
    if (this.quota().usedProfiles >= this.quota().maxProfiles) {
      this.quotaLockContext.set({
        reason: 'PROFILE_LIMIT_REACHED',
        currentPlan: this.quota().planCode,
        title: 'Cuota de perfiles alcanzada (1 / 1)',
        detail:
          'El bloqueo pesimista de ms-profile impide crear un segundo perfil en el Plan Básico.',
        currentUsageLabel: '1 de 1 perfiles activos en esta cuenta',
        proBenefitLabel:
          'Actualiza al Plan Pro para gestionar hasta 5 perfiles y marcas bajo una sola cuenta.',
      });
      this.viewState.set(QUOTA_LOCKED_STATE);
    }
  }

  addLinkNode(command: CreateLinkCommand): void {
    if (this.hasReachedLinkLimit()) {
      this.openQuotaLockForLinks();
      return;
    }
    this.nodes.update((items) => [...items, this.buildLinkNode(command, items.length + 1)]);
    this.recalculateLinkQuota();
  }

  moveNodeUp(nodeId: LinkId): void {
    this.swapNodeByOffset(nodeId, -1);
  }

  moveNodeDown(nodeId: LinkId): void {
    this.swapNodeByOffset(nodeId, 1);
  }

  activateNode(nodeId: LinkId): void {
    if (this.hasReachedLinkLimit()) {
      this.openQuotaLockForLinks();
      return;
    }
    this.updateNodeActiveFlag(nodeId, true);
  }

  deactivateNode(nodeId: LinkId): void {
    this.updateNodeActiveFlag(nodeId, false);
  }

  removeNode(nodeId: LinkId): void {
    this.nodes.update((items) =>
      withSequentialPositions(items.filter((item) => item.id !== nodeId)),
    );
    this.recalculateLinkQuota();
    if (this.nodes().length === 0) {
      this.viewState.set('EMPTY');
    }
  }

  upgradeToProPlan(): void {
    this.quota.update((current) => ({
      ...current,
      planCode: 'PRO',
      maxProfiles: 5,
      maxActiveLinks: 50,
      monthlyPriceLabel: PRO_MONTHLY_PRICE_LABEL,
    }));
    this.viewState.set('LOADED');
  }

  registerAccountAndClaimUsername(command: RegisterCredentialsCommand): void {
    this.profiles.update((list) =>
      list.map((profile, index) =>
        index === 0
          ? { ...profile, username: command.username, displayName: command.displayName }
          : profile,
      ),
    );
    this.viewState.set('LOADED');
  }

  resolvePublicProfileByUsername(username: string): PublicProfileReadModel {
    if (username.toLowerCase() === 'spam-account' || username.toLowerCase() === 'suspended') {
      return { profile: SUSPENDED_PROFILE, nodes: [] };
    }
    const current = this.activeProfile();
    return {
      profile: { ...current, username: username || current.username },
      nodes: this.nodes(),
    };
  }

  restoreDefaultNodes(): void {
    this.nodes.set(INITIAL_NODES);
    this.recalculateLinkQuota();
    this.viewState.set('LOADED');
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

  private applyTemplateId(templateId: TemplateId): void {
    this.profiles.update((list) =>
      list.map((item) =>
        item.id === this.activeProfileId() ? { ...item, activeTemplateId: templateId } : item,
      ),
    );
    this.viewState.set('LOADED');
  }

  private openQuotaLockForTheme(template: ThemeTemplate): void {
    this.quotaLockContext.set({
      reason: 'PREMIUM_THEME_REQUIRED',
      currentPlan: this.quota().planCode,
      title: `El tema ${template.name} requiere Plan Pro`,
      detail: `Los temas de categoría ${template.category} incluyen tokens avanzados exclusivos de la suscripción Pro.`,
      currentUsageLabel: 'Suscripción activa: Plan Básico ($0.00)',
      proBenefitLabel:
        'Desbloquea los 4 temas fundacionales, tipografías editoriales y hasta 5 perfiles.',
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
    const current = [...this.nodes()];
    const index = current.findIndex((item) => item.id === nodeId);
    const targetIndex = index + offset;
    if (index < 0 || targetIndex < 0 || targetIndex >= current.length) {
      return;
    }
    const temp = current[index];
    current[index] = current[targetIndex];
    current[targetIndex] = temp;
    this.nodes.set(withSequentialPositions(current));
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
