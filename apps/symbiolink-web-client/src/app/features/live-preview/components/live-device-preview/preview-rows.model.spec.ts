import { describe, expect, it } from 'vitest';
import { BioLinkNode } from '../../../../core/models/bio-link.model';
import { toPreviewRows } from './preview-rows.model';

const SECTION: BioLinkNode = {
  id: 's1',
  kind: 'SECTION',
  title: 'Publicaciones',
  position: 1,
  isActive: true,
};
const LINK: BioLinkNode = {
  id: 'l1',
  kind: 'LINK',
  title: 'Guía hexagonal',
  subtitle: 'Puertos y adaptadores',
  targetUrl: 'https://symbiolink.io/go/1',
  redirectSlug: '/go/1',
  actionLabel: 'Leer guía',
  position: 2,
  isActive: true,
  isQuotaLocked: false,
  clicksCount: 0,
  scheduleLabel: undefined,
};
const MEDIA: BioLinkNode = {
  id: 'm1',
  kind: 'MEDIA_EMBED',
  title: 'Episodio 42',
  episodeLabel: 'Temporada 4',
  durationLabel: '48 min',
  redirectSlug: '/go/ep42',
  position: 3,
  isActive: true,
};
const SOCIAL: BioLinkNode = {
  id: 'g1',
  kind: 'SOCIAL_GROUP',
  title: 'Canales',
  position: 4,
  isActive: true,
  channels: [
    { platformName: 'GitHub', handleLabel: 'github.com/x', redirectSlug: '/go/gh' },
    { platformName: 'LinkedIn', handleLabel: 'in/x', redirectSlug: '/go/li' },
  ],
};

describe('toPreviewRows', () => {
  it('Given a section, When mapped, Then it becomes a heading row', () => {
    expect(toPreviewRows([SECTION])).toEqual([
      { kind: 'heading', id: 's1', sourceId: 's1', sourceKind: 'BLOCK', title: 'Publicaciones' },
    ]);
  });

  it('Given a link, When mapped, Then it becomes a link row with its slug and action label', () => {
    expect(toPreviewRows([LINK])).toEqual([
      {
        kind: 'link',
        id: 'l1',
        sourceId: 'l1',
        sourceKind: 'LINK',
        href: '/go/1',
        title: 'Guía hexagonal',
        actionLabel: 'Leer guía',
      },
    ]);
  });

  it('Given a media embed, When mapped, Then it becomes a link row labelled Escuchar', () => {
    expect(toPreviewRows([MEDIA])).toEqual([
      {
        kind: 'link',
        id: 'm1',
        sourceId: 'm1',
        sourceKind: 'BLOCK',
        href: '/go/ep42',
        title: 'Episodio 42',
        actionLabel: 'Escuchar',
      },
    ]);
  });

  it('Given a social group, When mapped, Then it yields one Abrir row per channel', () => {
    expect(toPreviewRows([SOCIAL])).toEqual([
      {
        kind: 'link',
        id: 'g1-0',
        sourceId: 'g1',
        sourceKind: 'SOCIAL',
        href: '/go/gh',
        title: 'GitHub',
        actionLabel: 'Abrir',
      },
      {
        kind: 'link',
        id: 'g1-1',
        sourceId: 'g1',
        sourceKind: 'SOCIAL',
        href: '/go/li',
        title: 'LinkedIn',
        actionLabel: 'Abrir',
      },
    ]);
  });

  it('Given a divider node, When mapped, Then it yields a divider row preserving style and spacing', () => {
    expect(
      toPreviewRows([
        {
          id: 'd1',
          kind: 'DIVIDER',
          title: 'Sección',
          label: 'Sección',
          style: 'DASHED',
          spacingPx: 24,
          position: 5,
          isActive: true,
        },
      ]),
    ).toEqual([
      {
        kind: 'divider',
        id: 'd1',
        sourceId: 'd1',
        sourceKind: 'BLOCK',
        style: 'DASHED',
        label: 'Sección',
        spacingPx: 24,
      },
    ]);
  });

  it('Given inactive nodes, When mapped, Then they are skipped', () => {
    expect(toPreviewRows([{ ...LINK, isActive: false }, SECTION])).toHaveLength(1);
  });
});
