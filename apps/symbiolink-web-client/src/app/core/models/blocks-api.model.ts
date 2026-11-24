import type { BioLinkNode, DividerStyle } from './bio-link.model';

export type CustomBlockType = 'HEADER' | 'MEDIA_EMBED' | 'CONTACT' | 'DIVIDER';

export interface HeaderBlockConfig {
  readonly heading: string;
  readonly body?: string;
}

export interface MediaEmbedBlockConfig {
  readonly caption: string;
  readonly imageUrl: string;
  readonly altText?: string;
  readonly linkUrl?: string;
}

export interface ContactBlockConfig {
  readonly label: string;
  readonly email?: string;
  readonly phone?: string;
  readonly location?: string;
  readonly website?: string;
}

export interface DividerBlockConfig {
  readonly style?: DividerStyle;
  readonly label?: string;
  readonly spacingPx?: number;
}

export interface ContentBlockDto {
  readonly id: string;
  readonly profileId: string;
  readonly parentBlockId: string | null;
  readonly type: CustomBlockType | string;
  readonly sortOrder: number;
  readonly active: boolean;
  readonly configuration: string;
}

export interface CreateBlockApiRequest {
  readonly type: CustomBlockType;
  readonly sortOrder: number;
  readonly configuration: string;
}

export interface UpdateBlockApiRequest {
  readonly configuration?: string;
  readonly active?: boolean;
  readonly sortOrder?: number;
}

function asNonEmptyText(raw: unknown): string | undefined {
  if (typeof raw !== 'string') {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function parseBlockConfig(rawConfiguration: string): Readonly<Record<string, unknown>> {
  try {
    const parsed: unknown = JSON.parse(rawConfiguration);
    if (typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // Bloque legado o malformado: degradar a objeto vacío.
  }
  return {};
}

export function toPublicBlockNode(block: ContentBlockDto): BioLinkNode | undefined {
  const config = parseBlockConfig(block.configuration);
  switch (block.type) {
    case 'HEADER':
      return toSectionNode(block, config);
    case 'MEDIA_EMBED':
      return toMediaNode(block, config);
    case 'CONTACT':
      return toContactNode(block, config);
    case 'DIVIDER':
      return toDividerNode(block, config);
    default:
      return undefined;
  }
}

function toSectionNode(
  block: ContentBlockDto,
  config: Readonly<Record<string, unknown>>,
): BioLinkNode | undefined {
  const title = asNonEmptyText(config['heading']) ?? asNonEmptyText(config['text']);
  if (!title) {
    return undefined;
  }
  return {
    id: block.id,
    kind: 'SECTION',
    title,
    body: asNonEmptyText(config['body']),
    position: block.sortOrder,
    isActive: block.active,
  };
}

function toMediaNode(
  block: ContentBlockDto,
  config: Readonly<Record<string, unknown>>,
): BioLinkNode | undefined {
  const imageUrl = asNonEmptyText(config['imageUrl']);
  const caption = asNonEmptyText(config['caption']) ?? '';
  if (!imageUrl || caption.length === 0) {
    return undefined;
  }
  const linkUrl = asNonEmptyText(config['linkUrl']);
  return {
    id: block.id,
    kind: 'MEDIA_EMBED',
    title: caption,
    episodeLabel: caption,
    durationLabel: asNonEmptyText(config['altText']) ?? '',
    redirectSlug: linkUrl ?? '',
    imageUrl,
    altText: asNonEmptyText(config['altText']),
    linkUrl,
    position: block.sortOrder,
    isActive: block.active,
  };
}

function toContactNode(
  block: ContentBlockDto,
  config: Readonly<Record<string, unknown>>,
): BioLinkNode | undefined {
  const title = asNonEmptyText(config['label']);
  if (!title) {
    return undefined;
  }
  return {
    id: block.id,
    kind: 'CONTACT',
    title,
    email: asNonEmptyText(config['email']),
    phone: asNonEmptyText(config['phone']),
    location: asNonEmptyText(config['location']),
    website: asNonEmptyText(config['website']),
    position: block.sortOrder,
    isActive: block.active,
  };
}

const DEFAULT_DIVIDER_SPACING_PX = 20;
const MIN_DIVIDER_SPACING_PX = 4;
const MAX_DIVIDER_SPACING_PX = 64;

function normalizeDividerStyle(raw: unknown): DividerStyle {
  const upper = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
  if (upper === 'DASHED' || upper === 'SPACE') {
    return upper;
  }
  return 'SOLID';
}

function normalizeDividerSpacing(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_DIVIDER_SPACING_PX;
  }
  return Math.min(MAX_DIVIDER_SPACING_PX, Math.max(MIN_DIVIDER_SPACING_PX, Math.round(raw)));
}

function toDividerNode(
  block: ContentBlockDto,
  config: Readonly<Record<string, unknown>>,
): BioLinkNode {
  const label = asNonEmptyText(config['label']);
  return {
    id: block.id,
    kind: 'DIVIDER',
    title: label ?? 'Separador',
    style: normalizeDividerStyle(config['style']),
    label,
    spacingPx: normalizeDividerSpacing(config['spacingPx']),
    position: block.sortOrder,
    isActive: block.active,
  };
}
