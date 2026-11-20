import { BioLinkNode } from '../../../../core/models/bio-link.model';

export interface PreviewHeadingRow {
  readonly kind: 'heading';
  readonly id: string;
  readonly title: string;
}

export interface PreviewLinkRow {
  readonly kind: 'link';
  readonly id: string;
  readonly href: string;
  readonly title: string;
  readonly actionLabel: string;
  readonly iconKey?: string | null;
  readonly iconUrl?: string | null;
  readonly brandColor?: string | null;
}

export type PreviewRow = PreviewHeadingRow | PreviewLinkRow;

const MEDIA_ACTION_LABEL = 'Escuchar';
const CHANNEL_ACTION_LABEL = 'Abrir';

function rowsFor(node: BioLinkNode): readonly PreviewRow[] {
  switch (node.kind) {
    case 'SECTION':
      return [{ kind: 'heading', id: node.id, title: node.title }];
    case 'LINK': {
      const iconKey = node.iconKey ?? node.sourceCode;
      return [
        {
          kind: 'link',
          id: node.id,
          href: node.redirectSlug,
          title: node.title,
          actionLabel: node.actionLabel,
          ...(iconKey ? { iconKey } : {}),
          ...(node.iconUrl ? { iconUrl: node.iconUrl } : {}),
        },
      ];
    }
    case 'MEDIA_EMBED':
      return [
        {
          kind: 'link',
          id: node.id,
          href: node.linkUrl ?? node.redirectSlug,
          title: node.title,
          actionLabel: node.imageUrl ? CHANNEL_ACTION_LABEL : MEDIA_ACTION_LABEL,
        },
      ];
    case 'CONTACT':
      return [{ kind: 'heading', id: node.id, title: node.title }];
    case 'SOCIAL_GROUP':
      return node.channels.map((channel, index) => {
        const iconKey = channel.iconKey ?? channel.sourceCode;
        return {
          kind: 'link',
          id: `${node.id}-${index}`,
          href: channel.redirectSlug,
          title: channel.platformName,
          actionLabel: CHANNEL_ACTION_LABEL,
          ...(iconKey ? { iconKey } : {}),
          ...(channel.iconUrl ? { iconUrl: channel.iconUrl } : {}),
          ...(channel.brandColor ? { brandColor: channel.brandColor } : {}),
        };
      });
  }
}

/** Filas del espejo móvil: solo nodos activos; un grupo social se expande en una fila por canal. */
export function toPreviewRows(nodes: readonly BioLinkNode[]): readonly PreviewRow[] {
  return nodes.filter((node) => node.isActive).flatMap(rowsFor);
}
