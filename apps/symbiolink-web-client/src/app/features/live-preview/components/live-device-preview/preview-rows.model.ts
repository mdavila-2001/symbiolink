import { BioLinkNode, DividerStyle } from '../../../../core/models/bio-link.model';

export type StageViewportMode = 'mobile' | 'desktop';
export type StageActionCategory = 'LINK' | 'BLOCK';
export type PreviewSourceKind = 'LINK' | 'BLOCK' | 'SOCIAL';

export interface StageItemActionEvent {
  readonly id: string;
  readonly category: StageActionCategory;
}

export interface PreviewHeadingRow {
  readonly kind: 'heading';
  readonly id: string;
  readonly sourceId?: string;
  readonly sourceKind?: PreviewSourceKind;
  readonly title: string;
}

export interface PreviewDividerRow {
  readonly kind: 'divider';
  readonly id: string;
  readonly sourceId?: string;
  readonly sourceKind?: PreviewSourceKind;
  readonly style: DividerStyle;
  readonly label?: string;
  readonly spacingPx: number;
}

export interface PreviewLinkRow {
  readonly kind: 'link';
  readonly id: string;
  readonly sourceId?: string;
  readonly sourceKind?: PreviewSourceKind;
  readonly href: string;
  readonly title: string;
  readonly actionLabel: string;
  readonly imageUrl?: string;
  readonly iconKey?: string | null;
  readonly iconUrl?: string | null;
  readonly brandColor?: string | null;
}

export type PreviewRow = PreviewHeadingRow | PreviewDividerRow | PreviewLinkRow;

const MEDIA_ACTION_LABEL = 'Escuchar';
const CHANNEL_ACTION_LABEL = 'Abrir';

function rowsFor(node: BioLinkNode): readonly PreviewRow[] {
  switch (node.kind) {
    case 'SECTION':
      return [{ kind: 'heading', id: node.id, sourceId: node.id, sourceKind: 'BLOCK', title: node.title }];
    case 'LINK': {
      const iconKey = node.iconKey ?? node.sourceCode;
      return [
        {
          kind: 'link',
          id: node.id,
          sourceId: node.id,
          sourceKind: 'LINK',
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
          sourceId: node.id,
          sourceKind: 'BLOCK',
          href: node.linkUrl ?? node.redirectSlug,
          title: node.title,
          actionLabel: node.imageUrl ? CHANNEL_ACTION_LABEL : MEDIA_ACTION_LABEL,
          ...(node.imageUrl ? { imageUrl: node.imageUrl } : {}),
        },
      ];
    case 'CONTACT':
      return [{ kind: 'heading', id: node.id, sourceId: node.id, sourceKind: 'BLOCK', title: node.title }];
    case 'DIVIDER':
      return [
        {
          kind: 'divider',
          id: node.id,
          sourceId: node.id,
          sourceKind: 'BLOCK',
          style: node.style,
          spacingPx: node.spacingPx,
          ...(node.label ? { label: node.label } : {}),
        },
      ];
    case 'SOCIAL_GROUP':
      return node.channels.map((channel, index) => {
        const iconKey = channel.iconKey ?? channel.sourceCode;
        return {
          kind: 'link',
          id: `${node.id}-${index}`,
          sourceId: channel.id ?? node.id,
          sourceKind: 'SOCIAL',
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
