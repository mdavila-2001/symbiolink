import { ProblemDetails, QuotaLockContext } from '../../core/models/view-state.model';

/** Datos de ejemplo solo para la galería de desarrollo: nunca se importan desde código de producción. */
export const SAMPLE_PROBLEM: ProblemDetails = {
  type: 'https://symbiolink.io/problems/quota-locked',
  title: 'Cuota del plan alcanzada',
  status: 403,
  detail: 'La cuenta alcanzó el máximo de enlaces activos permitido por su plan.',
  instance: '/api/v1/profiles/prf-1/links',
  code: 'ERR_QUOTA_LOCKED_403',
  timestamp: '2026-11-06T12:00:00Z',
  traceId: '4bf92f3577b34da6a3ce929d0e0e4736',
};

export const SAMPLE_QUOTA_LOCKS: readonly QuotaLockContext[] = [
  {
    reason: 'LINK_LIMIT_REACHED',
    currentPlan: 'BASICO',
    title: 'Límite de enlaces activos alcanzado',
    detail: 'Tu plan Básico permite 5 enlaces activos. Pausa uno o actualiza tu plan para publicar más.',
    currentUsageLabel: '5 de 5 enlaces activos',
    proBenefitLabel: 'El plan Pro incluye enlaces activos ilimitados.',
  },
  {
    reason: 'PREMIUM_THEME_REQUIRED',
    currentPlan: 'BASICO',
    title: 'El tema Creator requiere Plan Pro',
    detail: 'Los temas premium están disponibles solo en el plan Pro.',
    currentUsageLabel: 'Tema actual: Minimalist Clean',
    proBenefitLabel: 'El plan Pro desbloquea los temas Creator y Professional.',
  },
];

export const SAMPLE_PASSWORD = 'S3creta!Segura#2026';
