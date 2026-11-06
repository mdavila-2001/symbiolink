import { describe, expect, it } from 'vitest';
import {
  asMediaEmbed,
  asSocialGroup,
  asStandardLink,
  BioLinkNode,
  MediaEmbedNode,
  SectionDividerNode,
  SocialGroupNode,
  StandardLinkNode,
} from './bio-link.model';

const SECTION: SectionDividerNode = { id: 's', kind: 'SECTION', title: 'Sección', position: 1, isActive: true };
const LINK: StandardLinkNode = {
  id: 'l',
  kind: 'LINK',
  title: 'Enlace',
  subtitle: '',
  targetUrl: 'https://symbiolink.io/a',
  redirectSlug: '/go/a',
  actionLabel: 'Abrir',
  position: 2,
  isActive: true,
  isQuotaLocked: false,
  clicksCount: 0,
  scheduleLabel: undefined,
};
const MEDIA: MediaEmbedNode = {
  id: 'm',
  kind: 'MEDIA_EMBED',
  title: 'Audio',
  episodeLabel: 'Ep 1',
  durationLabel: '10 min',
  redirectSlug: '/go/m',
  position: 3,
  isActive: true,
};
const SOCIAL: SocialGroupNode = { id: 'g', kind: 'SOCIAL_GROUP', title: 'Redes', channels: [], position: 4, isActive: true };
const ALL: readonly BioLinkNode[] = [SECTION, LINK, MEDIA, SOCIAL];

describe('bio-link node narrowing helpers', () => {
  it.each([
    ['asStandardLink', asStandardLink, LINK],
    ['asMediaEmbed', asMediaEmbed, MEDIA],
    ['asSocialGroup', asSocialGroup, SOCIAL],
  ] as const)('Given every node kind, When %s narrows, Then only its own kind comes back', (_name, narrow, expected) => {
    const narrowed = ALL.map((node) => narrow(node));

    expect(narrowed.filter((node) => node !== undefined)).toEqual([expected]);
  });
});
