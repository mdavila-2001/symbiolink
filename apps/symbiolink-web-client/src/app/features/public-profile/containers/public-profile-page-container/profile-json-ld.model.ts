import { UserProfileSummary } from '../../../../core/models/bio-link.model';

/** Id estable de la etiqueta `<script>` para reemplazarla en cada navegación. */
export const JSON_LD_SCRIPT_ID = 'symbiolink-jsonld';

/** Datos estructurados schema.org `ProfilePage` con la entidad `Person` del perfil. */
export function buildProfileJsonLd(
  profile: UserProfileSummary,
  socialUrls: readonly string[] = [],
): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      name: profile.displayName,
      alternateName: profile.username,
      description: profile.bio,
      image: profile.avatarUrl,
      ...(socialUrls.length > 0 ? { sameAs: socialUrls } : {}),
    },
  });
}
