import { describe, expect, it } from 'vitest';
import { UserProfileSummary } from '../../../../core/models/bio-link.model';
import { buildProfileJsonLd, JSON_LD_SCRIPT_ID } from './profile-json-ld.model';

const PROFILE: UserProfileSummary = {
  id: 'prf-1',
  accountId: 'acc-1',
  username: 'valeria.arch',
  displayName: 'Valeria Montes',
  roleTitle: 'Arquitecta Principal',
  bio: 'Diseño sistemas distribuidos.',
  avatarUrl: '/assets/valeria-portrait.svg',
  locationLabel: 'Madrid',
  status: 'ACTIVE',
  activeTemplateId: 'minimal',
  totalViews: 0,
  totalClicks: 0,
};

describe('buildProfileJsonLd', () => {
  it('Given a profile, When serialised, Then it is a schema.org ProfilePage with a Person entity', () => {
    const document: unknown = JSON.parse(buildProfileJsonLd(PROFILE));

    expect(document).toEqual({
      '@context': 'https://schema.org',
      '@type': 'ProfilePage',
      mainEntity: {
        '@type': 'Person',
        name: 'Valeria Montes',
        alternateName: 'valeria.arch',
        description: 'Diseño sistemas distribuidos.',
        image: '/assets/valeria-portrait.svg',
      },
    });
  });

  it('Given the script id, When read, Then it is the stable id used to replace the tag', () => {
    expect(JSON_LD_SCRIPT_ID).toBe('symbiolink-jsonld');
  });
});
