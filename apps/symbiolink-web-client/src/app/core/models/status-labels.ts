/**
 * Etiquetas en español para los valores técnicos que llegan en inglés desde las APIs.
 * Los valores de la base de datos y de los contratos NO cambian: esto solo decide qué ve la persona.
 * Un valor desconocido se muestra tal cual, para que un estado nuevo del backend no desaparezca de la UI.
 */
type LabelMap = Readonly<Record<string, string>>;

const ACCOUNT_STATUS_LABELS: LabelMap = {
  ACTIVE: 'Activa',
  SUSPENDED: 'Suspendida',
  PENDING_VERIFICATION: 'Pendiente de verificación',
};

const ACCOUNT_ROLE_LABELS: LabelMap = {
  ROLE_ADMIN: 'Administrador',
  ROLE_USER: 'Usuario',
};

const SUBSCRIPTION_STATUS_LABELS: LabelMap = {
  ACTIVE: 'Activa',
  PAST_DUE: 'Pago vencido',
  CANCELED: 'Cancelada',
  EXPIRED: 'Expirada',
};

const PAYMENT_STATUS_LABELS: LabelMap = {
  PENDING: 'Pendiente',
  SUCCEEDED: 'Pagado',
  FAILED: 'Fallido',
  CANCELED: 'Cancelado',
  REFUNDED: 'Reembolsado',
};

const CARD_STATUS_LABELS: LabelMap = {
  BLOCKED: 'Bloqueada',
  UNBLOCKED: 'Desbloqueada',
};

const PROFILE_STATUS_LABELS: LabelMap = {
  ACTIVE: 'Publicado',
  SUSPENDED: 'Suspendido',
};

const BLOCK_TYPE_LABELS: LabelMap = {
  HEADER: 'Encabezado',
  MEDIA_EMBED: 'Contenido multimedia',
  CONTACT: 'Contacto',
  DIVIDER: 'Separador',
};

function labelOrRaw(labels: LabelMap, value: string): string {
  return labels[value] ?? value;
}

export const accountStatusLabel = (status: string): string =>
  labelOrRaw(ACCOUNT_STATUS_LABELS, status);
export const accountRoleLabel = (role: string): string => labelOrRaw(ACCOUNT_ROLE_LABELS, role);
export const subscriptionStatusLabel = (status: string): string =>
  labelOrRaw(SUBSCRIPTION_STATUS_LABELS, status);
export const paymentStatusLabel = (status: string): string =>
  labelOrRaw(PAYMENT_STATUS_LABELS, status);
export const cardStatusLabel = (status: string): string => labelOrRaw(CARD_STATUS_LABELS, status);
export const profileStatusLabel = (status: string): string =>
  labelOrRaw(PROFILE_STATUS_LABELS, status);
export const blockTypeLabel = (type: string): string => labelOrRaw(BLOCK_TYPE_LABELS, type);
