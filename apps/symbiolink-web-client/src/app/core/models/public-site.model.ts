/** Dominio público de las fachadas `/:username`. */
export const PUBLIC_SITE_HOST = 'symbiolink.io';

export const PUBLIC_SITE_ORIGIN = `https://${PUBLIC_SITE_HOST}`;

/** Perfil de demostración al que apunta la raíz y los enlaces de ejemplo. */
export const DEFAULT_PUBLIC_USERNAME = 'valeria.arch';

export function publicProfileUrl(username: string): string {
  return `${PUBLIC_SITE_ORIGIN}/${username}`;
}

export function publicProfileLabel(username: string): string {
  return `${PUBLIC_SITE_HOST}/${username}`;
}
