import { UserProfileSummary } from '../../../../core/models/bio-link.model';

export const JSON_LD_SCRIPT_ID = 'symbiolink-jsonld';

/** Datos estructurados Schema.org (`ProfilePage` + `Person`) del perfil público, serializados para un `<script>`. */
export function buildProfileJsonLd(profile: UserProfileSummary): string {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    mainEntity: {
      '@type': 'Person',
      name: profile.displayName,
      alternateName: profile.username,
      description: profile.bio,
      image: profile.avatarUrl,
    },
  });
}
