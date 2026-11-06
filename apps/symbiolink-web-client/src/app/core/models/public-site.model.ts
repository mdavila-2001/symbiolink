const PUBLIC_SITE_HOST = 'symbiolink.io';

export const PUBLIC_SITE_ORIGIN = `https://${PUBLIC_SITE_HOST}`;

/** Perfil de demostración al que apuntan la ruta raíz y los enlaces de ejemplo. */
export const DEFAULT_PUBLIC_USERNAME = 'valeria.arch';

export function publicProfileUrl(username: string): string {
  return `${PUBLIC_SITE_ORIGIN}/${username}`;
}

/** Dirección corta para mostrar en pantalla, sin esquema. */
export function publicProfileLabel(username: string): string {
  return `${PUBLIC_SITE_HOST}/${username}`;
}
