import {
  AccountQuotaSummary,
  BioLinkNode,
  UserProfileSummary,
} from '../../core/models/bio-link.model';
import { ProblemDetails, QuotaLockContext } from '../../core/models/view-state.model';

/**
 * Datos de ejemplo solo para la galería `/dev/ui`. Nunca se importan desde código de producción.
 */

/** Una contraseña por nivel del medidor de fuerza (0 a 4) con la política de 14 caracteres. */
export const STRENGTH_SAMPLES: readonly string[] = [
  '',
  'corta',
  'soloMinusculas',
  'Minusculas1YMayusculas',
  'Minusculas1-YMayusculas',
];

export const SAMPLE_PROBLEM: ProblemDetails = {
  type: 'https://errors.symbiolink.io/v1/resource-locked',
  title: 'Account Quota Exceeded',
  status: 403,
  detail: 'Profile or premium template limit reached for current subscription tier.',
  instance: '/api/v1/profiles',
  code: 'ERR_QUOTA_LOCKED_403',
  timestamp: '2026-11-05T19:00:00Z',
  traceId: 'c8a412f1-6782-4fa0-b3e9-74d6f8510a22',
};

export const SAMPLE_QUOTA_LOCKS: readonly QuotaLockContext[] = [
  {
    reason: 'LINK_LIMIT_REACHED',
    currentPlan: 'BASICO',
    title: 'Límite de 5 enlaces activos alcanzado',
    detail: 'Has alcanzado el tope de enlaces simultáneos permitidos en el Plan Básico.',
    currentUsageLabel: '5 de 5 enlaces activos',
    proBenefitLabel: 'Actualiza a Plan Pro para publicar enlaces y secciones sin límite de cuota.',
  },
  {
    reason: 'PREMIUM_THEME_REQUIRED',
    currentPlan: 'BASICO',
    title: 'El tema Creator Vibrant requiere Plan Pro',
    detail:
      'Los temas de categoría CREATOR incluyen tokens avanzados exclusivos de la suscripción Pro.',
    currentUsageLabel: 'Suscripción activa: Plan Básico ($0.00)',
    proBenefitLabel:
      'Desbloquea los 4 temas fundacionales, tipografías editoriales y hasta 5 perfiles.',
  },
];

/** Un nodo de cada tipo del árbol de enlaces. */
export const SAMPLE_NODES: readonly BioLinkNode[] = [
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
    subtitle: 'Guía práctica de puertos, adaptadores y dominio puro.',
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
    title: 'Workshop en vivo: RabbitMQ Transactional Outbox',
    subtitle: 'Entrega garantizada, idempotencia en consumidores y trazabilidad.',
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
    id: 'med-ep42',
    kind: 'MEDIA_EMBED',
    title: 'Episodio 42: Event Sourcing y Consistencia Eventual',
    episodeLabel: 'Podcast de Ingeniería de Software · Temporada 4',
    durationLabel: '48 min de audio técnico',
    redirectSlug: '/go/ep42-audio',
    position: 4,
    isActive: true,
  },
  {
    id: 'soc-main',
    kind: 'SOCIAL_GROUP',
    title: 'Canales de ingeniería y código abierto',
    position: 5,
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

/** Un enlace pausado para mostrar el estado "Pausado" y la acción "Activar". */
export const SAMPLE_PAUSED_LINK: BioLinkNode = {
  id: 'lnk-django-clean',
  kind: 'LINK',
  title: 'Repositorio: Clean Architecture en Python 3.12 y Django',
  subtitle: 'Implementación de referencia con dataclasses inmutables.',
  targetUrl: 'https://symbiolink.io/go/7e3b91c2',
  redirectSlug: '/go/7e3b91c2',
  actionLabel: 'Explorar código',
  position: 6,
  isActive: false,
  isQuotaLocked: false,
  clicksCount: 980,
  scheduleLabel: undefined,
};

export const SAMPLE_PROFILE: UserProfileSummary = {
  id: 'prf-valeria-01',
  accountId: 'acc-9b1deb4d',
  username: 'valeria.arch',
  displayName: 'Valeria Montes',
  roleTitle: 'Arquitecta Principal de Sistemas Distribuidos',
  bio: 'Diseño infraestructuras resilientes con Java 27, arquitectura hexagonal, RabbitMQ Transactional Outbox y Angular SSR.',
  avatarUrl: '/assets/valeria-portrait.svg',
  locationLabel: 'Madrid · Sistemas Distribuidos',
  status: 'ACTIVE',
  activeTemplateId: 'minimal',
  totalViews: 12480,
  totalClicks: 4910,
};

export const SAMPLE_PROFILES: readonly UserProfileSummary[] = [
  SAMPLE_PROFILE,
  {
    ...SAMPLE_PROFILE,
    id: 'prf-studio-02',
    username: 'valeria.studio',
    displayName: 'Valeria Studio',
    activeTemplateId: 'dark',
  },
];

export const SAMPLE_QUOTA: AccountQuotaSummary = {
  planCode: 'BASICO',
  usedProfiles: 1,
  maxProfiles: 1,
  usedActiveLinks: 4,
  maxActiveLinks: 5,
  monthlyPriceLabel: '$0.00 / mes',
};

export const SAMPLE_QUOTA_PRO: AccountQuotaSummary = {
  planCode: 'PRO',
  usedProfiles: 2,
  maxProfiles: 5,
  usedActiveLinks: 12,
  maxActiveLinks: 50,
  monthlyPriceLabel: '$6.99 / mes',
};
