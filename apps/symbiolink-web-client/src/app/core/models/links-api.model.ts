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

export interface LinkApiResponse {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string | null;
  readonly targetUrl: string;
  readonly position: number;
  readonly isActive: boolean;
  readonly clicksCount?: number;
}

const DEFAULT_LINK_SUBTITLE = 'Enlace verificado en la red SymbioLink';
const DEFAULT_ACTION_LABEL = 'Abrir recurso';

export function toBioLinkNode(dto: LinkApiResponse): StandardLinkNode {
  return {
    id: dto.id,
    kind: 'LINK',
    title: dto.title,
    subtitle: dto.subtitle ?? DEFAULT_LINK_SUBTITLE,
    targetUrl: dto.targetUrl,
    redirectSlug: `/go/${dto.id}`,
    actionLabel: DEFAULT_ACTION_LABEL,
    position: dto.position,
    isActive: dto.isActive,
    isQuotaLocked: false,
    clicksCount: dto.clicksCount ?? 0,
    scheduleLabel: undefined,
  };
}
