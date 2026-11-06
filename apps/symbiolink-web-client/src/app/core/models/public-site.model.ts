export const PUBLIC_SITE_ORIGIN = 'https://symbiolink.io';

/** Perfil de demostración al que apuntan la ruta raíz y los enlaces de ejemplo. */
export const DEFAULT_PUBLIC_USERNAME = 'valeria.arch';

export function publicProfileUrl(username: string): string {
  return `${PUBLIC_SITE_ORIGIN}/${username}`;
}
