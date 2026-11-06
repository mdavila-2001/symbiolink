import { describe, expect, it } from 'vitest';
import { UserProfileSummary } from '../../../../core/models/bio-link.model';
import { buildProfileJsonLd } from './profile-json-ld.model';

const PROFILE = {
  displayName: 'Ana Pérez',
  username: 'ana',
  bio: 'Arquitecta de software',
  avatarUrl: '/assets/ana.svg',
} as UserProfileSummary;

describe('buildProfileJsonLd', () => {
  it('Given a profile, When built, Then it is a Schema.org ProfilePage about a Person', () => {
    const data: unknown = JSON.parse(buildProfileJsonLd(PROFILE));

    expect(data).toEqual({
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      mainEntity: {
        '@type': 'Person',
        name: 'Ana Pérez',
        alternateName: 'ana',
        description: 'Arquitecta de software',
        image: '/assets/ana.svg',
      },
    });
  });

  it('Given text with markup characters, When built, Then the output stays valid JSON', () => {
    const json = buildProfileJsonLd({ ...PROFILE, bio: '</script><b>"hola"</b>' });

    expect(() => JSON.parse(json)).not.toThrow();
  });
});
