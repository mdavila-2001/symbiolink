import type { PublicProfileReadModel, UserProfileSummary } from './bio-link.model';
import { toBioLinkNode, type LinkApiResponse } from './links-api.model';
import { DEFAULT_TEMPLATE_ID, type TemplateId } from './theme-template.model';

export interface CreateProfileRequest {
  readonly displayName?: string;
}

export interface ClaimUsernameRequest {
  readonly username: string;
}

/** Respuesta de `GET/POST /profiles` y `POST /profiles/{id}/claim-username` (ms-profile). */
export interface ProfileDto {
  readonly id: string;
  readonly username: string | null;
  readonly displayName: string;
  readonly status: 'PENDING' | 'ACTIVE' | 'SUSPENDED';
  readonly bio?: string | null;
  readonly avatarUrl?: string | null;
  readonly themeId?: string | null;
  readonly hideBranding?: boolean;
}

/** Respuesta de `GET /api/v1/public/profiles/:username` (ms-profile). */
export interface PublicProfileApiResponse {
  readonly id: string;
  readonly username: string;
  readonly displayName: string;
  readonly bio: string | null;
  readonly avatarUrl: string | null;
  readonly themeId: string | null;
  readonly hideBranding: boolean;
  readonly links: readonly LinkApiResponse[];
}

const VALID_TEMPLATE_IDS: ReadonlySet<string> = new Set<TemplateId>([
  'minimal',
  'dark',
  'creator',
  'professional',
]);

export function resolveTemplateId(themeId?: string | null): TemplateId {
  return themeId !== undefined && themeId !== null && VALID_TEMPLATE_IDS.has(themeId)
    ? (themeId as TemplateId)
    : DEFAULT_TEMPLATE_ID;
}

export const EMPTY_REAL_PROFILE_BASE: UserProfileSummary = {
  id: '',
  accountId: '',
  username: '',
  displayName: '',
  roleTitle: 'Creador en SymbioLink',
  bio: '',
  avatarUrl: '/assets/valeria-portrait.svg',
  locationLabel: '',
  status: 'ACTIVE',
  activeTemplateId: DEFAULT_TEMPLATE_ID,
  hideBranding: false,
  totalViews: 0,
  totalClicks: 0,
};

export function toUserProfileSummary(
  dto: ProfileDto,
  accountId: string,
  base: UserProfileSummary,
): UserProfileSummary {
  return {
    ...base,
    id: dto.id,
    accountId,
    username: dto.username ?? base.username,
    displayName: dto.displayName,
    bio: dto.bio ?? base.bio,
    avatarUrl: dto.avatarUrl || base.avatarUrl,
    activeTemplateId: dto.themeId !== undefined ? resolveTemplateId(dto.themeId) : base.activeTemplateId,
    hideBranding: dto.hideBranding ?? base.hideBranding,
    status: dto.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
  };
}

export function toPublicProfileReadModel(dto: PublicProfileApiResponse): PublicProfileReadModel {
  const profile: UserProfileSummary = {
    ...EMPTY_REAL_PROFILE_BASE,
    id: dto.id,
    accountId: dto.id,
    username: dto.username,
    displayName: dto.displayName,
    bio: dto.bio ?? '',
    avatarUrl: dto.avatarUrl || EMPTY_REAL_PROFILE_BASE.avatarUrl,
    status: 'ACTIVE',
    activeTemplateId: resolveTemplateId(dto.themeId),
    hideBranding: dto.hideBranding,
  };
  const nodes = dto.links.map((item) => toBioLinkNode(item));
  return { profile, nodes };
}
