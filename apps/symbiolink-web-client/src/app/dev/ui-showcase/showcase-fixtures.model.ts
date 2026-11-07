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
    detail: 'Los temas de categoría CREATOR incluyen tokens avanzados exclusivos de la suscripción Pro.',
    currentUsageLabel: 'Suscripción activa: Plan Básico ($0.00)',
    proBenefitLabel: 'Desbloquea los 4 temas fundacionales, tipografías editoriales y hasta 5 perfiles.',
  },
];
