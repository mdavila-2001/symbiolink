import type { StandardLinkNode } from './bio-link.model';

export interface CreateLinkApiRequest {
  readonly title: string;
  readonly targetUrl: string;
  readonly subtitle?: string;
}

export interface UpdateLinkApiRequest {
  readonly title?: string;
  readonly targetUrl?: string;
  readonly subtitle?: string;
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
}

const DEFAULT_LINK_SUBTITLE = 'Enlace verificado en la red SymbioLink';
const DEFAULT_ACTION_LABEL = 'Abrir recurso';
/** Same-origin redirect served by the gateway through the `/api` proxy (the web server has no `/go` route). */
const REDIRECT_PATH = '/api/v1/go/';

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
    redirectSlug: `${REDIRECT_PATH}${dto.id}`,
    actionLabel: DEFAULT_ACTION_LABEL,
    position: dto.position ?? dto.sortOrder ?? 1,
    isActive: dto.isActive ?? dto.active ?? true,
    isQuotaLocked: false,
    clicksCount: dto.clicksCount ?? 0,
    scheduleLabel: formatScheduleLabel(dto.scheduleStart, dto.scheduleEnd),
  };
}
