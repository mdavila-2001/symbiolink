import { describe, expect, it } from 'vitest';
import { asMediaEmbed, asSocialGroup, asStandardLink, BioLinkNode } from './bio-link.model';

const SECTION: BioLinkNode = {
  id: 's',
  kind: 'SECTION',
  title: 'Sección',
  position: 1,
  isActive: true,
};
const LINK: BioLinkNode = {
  id: 'l',
  kind: 'LINK',
  title: 'Enlace',
  subtitle: '',
  targetUrl: 'https://symbiolink.io/go/x',
  redirectSlug: '/go/x',
  actionLabel: 'Abrir',
  position: 2,
  isActive: true,
  isQuotaLocked: false,
  clicksCount: 0,
  scheduleLabel: undefined,
};
const MEDIA: BioLinkNode = {
  id: 'm',
  kind: 'MEDIA_EMBED',
  title: 'Episodio',
  episodeLabel: 'Temporada 1',
  durationLabel: '10 min',
  redirectSlug: '/go/m',
  position: 3,
  isActive: true,
};
const SOCIAL: BioLinkNode = {
  id: 'g',
  kind: 'SOCIAL_GROUP',
  title: 'Canales',
  channels: [],
  position: 4,
  isActive: true,
};

describe('bio-link node helpers', () => {
  it.each([
    [asStandardLink, LINK, [SECTION, MEDIA, SOCIAL]],
    [asMediaEmbed, MEDIA, [SECTION, LINK, SOCIAL]],
    [asSocialGroup, SOCIAL, [SECTION, LINK, MEDIA]],
  ] as const)(
    'Given the matching kind, When narrowed, Then it returns the node and undefined otherwise',
    (narrow, match, others) => {
      expect(narrow(match)).toBe(match);
      for (const other of others) {
        expect(narrow(other)).toBeUndefined();
      }
    },
  );
});
