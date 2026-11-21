import type { StandardLinkNode } from './bio-link.model';

export interface CreateLinkApiRequest {
  readonly title: string;
  readonly targetUrl: string;
  readonly subtitle?: string;
  readonly sourceCode?: string;
  readonly iconKey?: string;
}

export interface UpdateLinkApiRequest {
  readonly title?: string;
  readonly targetUrl?: string;
  readonly subtitle?: string;
  readonly sourceCode?: string;
  readonly iconKey?: string;
}

export interface ReorderLinksApiRequest {
  readonly linkIds: readonly string[];
}

export interface ScheduleLinkApiRequest {
  readonly scheduleStart: string | null;
  readonly scheduleEnd: string | null;
}

export interface LinkApiResponse {
  readonly id: string;
  readonly profileId?: string;
  readonly title: string;
  readonly subtitle?: string | null;
  readonly targetUrl: string;
  readonly url?: string;
  readonly position: number;
  readonly sortOrder?: number;
  readonly isActive: boolean;
  readonly active?: boolean;
  readonly clicksCount?: number;
  readonly scheduleStart?: string | null;
  readonly scheduleEnd?: string | null;
  readonly sourceCode?: string | null;
  readonly iconKey?: string | null;
  readonly iconUrl?: string | null;
}

const DEFAULT_LINK_SUBTITLE = 'Enlace verificado en la red SymbioLink';
const DEFAULT_ACTION_LABEL = 'Abrir recurso';

function formatScheduleLabel(start?: string | null, end?: string | null): string | undefined {
  if (!start && !end) {
    return undefined;
  }
  return 'Programado';
}

export function toBioLinkNode(dto: LinkApiResponse): StandardLinkNode {
  return {
    id: dto.id,
    kind: 'LINK',
    title: dto.title,
    subtitle: dto.subtitle ?? DEFAULT_LINK_SUBTITLE,
    targetUrl: dto.targetUrl ?? dto.url ?? '',
    redirectSlug: `/go/${dto.id}`,
    actionLabel: DEFAULT_ACTION_LABEL,
    position: dto.position ?? dto.sortOrder ?? 1,
    isActive: dto.isActive ?? dto.active ?? true,
    isQuotaLocked: false,
    clicksCount: dto.clicksCount ?? 0,
    scheduleLabel: formatScheduleLabel(dto.scheduleStart, dto.scheduleEnd),
    scheduleStart: dto.scheduleStart ?? null,
    scheduleEnd: dto.scheduleEnd ?? null,
    ...(dto.sourceCode !== undefined ? { sourceCode: dto.sourceCode } : {}),
    ...(dto.iconKey !== undefined ? { iconKey: dto.iconKey } : {}),
    ...(dto.iconUrl !== undefined ? { iconUrl: dto.iconUrl } : {}),
  };
}
