import type { BioLinkNode, PublicProfileReadModel, SocialChannelItem, UserProfileSummary } from './bio-link.model';
import { toPublicBlockNode, type ContentBlockDto } from './blocks-api.model';
import { toBioLinkNode, type LinkApiResponse } from './links-api.model';
import { DEFAULT_TEMPLATE_ID, type TemplateId } from './theme-template.model';

export const ALLOWED_SOCIAL_PLATFORMS = [
  'instagram',
  'youtube',
  'tiktok',
  'x',
  'github',
  'linkedin',
  'facebook',
  'twitch',
] as const;

export type SocialPlatformCode = (typeof ALLOWED_SOCIAL_PLATFORMS)[number];

export const MAX_SOCIAL_LINKS = 8;

export const SOCIAL_PLATFORM_LABELS: Readonly<Record<SocialPlatformCode, string>> = {
  instagram: 'Instagram',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  x: 'X (Twitter)',
  github: 'GitHub',
  linkedin: 'LinkedIn',
  facebook: 'Facebook',
  twitch: 'Twitch',
};

export interface SocialLinkDto {
  readonly platform: SocialPlatformCode;
  readonly url: string;
}

export interface SocialLinksResponseDto {
  readonly profileId: string;
  readonly socialLinks: readonly SocialLinkDto[];
}

export interface CreateProfileRequest {
  readonly displayName?: string;
}

export interface ClaimUsernameRequest {
  readonly username: string;
}

export interface UpdateProfileDetailsRequest {
  readonly displayName: string;
  readonly bio?: string | null;
}

export interface UpdateAvatarRequest {
  readonly avatarUrl: string | null;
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
  readonly socialLinks?: readonly SocialLinkDto[];
  readonly blocks?: readonly ContentBlockDto[];
}

export function resolveTemplateId(themeId?: string | null): TemplateId {
  if (themeId === undefined || themeId === null) {
    return DEFAULT_TEMPLATE_ID;
  }
  const normalized = themeId.trim().toLowerCase();
  return normalized.length > 0 ? normalized : DEFAULT_TEMPLATE_ID;
}

export function isSocialPlatformCode(raw: string): raw is SocialPlatformCode {
  return ALLOWED_SOCIAL_PLATFORMS.includes(raw as SocialPlatformCode);
}

export function validateHttpsSocialUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || trimmed.length > 512 || /\s/.test(trimmed)) {
    return 'Indica una URL HTTPS sin espacios.';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.hostname.length === 0) {
      return 'Solo se permiten enlaces con esquema https:// y dominio válido.';
    }
    return null;
  } catch {
    return 'Formato de URL inválido. Ejemplo: https://github.com/usuario';
  }
}

export const EMPTY_REAL_PROFILE_BASE: UserProfileSummary = {
  id: '',
  accountId: '',
  username: '',
  displayName: '',
  roleTitle: '',
  bio: '',
  avatarUrl: '',
  locationLabel: '',
  status: 'ACTIVE',
  activeTemplateId: DEFAULT_TEMPLATE_ID,
  hideBranding: false,
  totalViews: 0,
  totalClicks: 0,
};

const LOCAL_MINIO_HOSTNAME = 'minio';
const LOCAL_MINIO_PORT = '9000';
const MEDIA_BUCKET_PREFIX = '/symbiolink-media';
const MEDIA_FILES_PREFIX = '/api/v1/media/files';

/**
 * Avatares guardados antes de existir `publicUrl` apuntan a MinIO con una firma que ya venció:
 * se reescriben a la ruta estable de ms-media (el nombre del objeto es el hash del contenido).
 */
function toStableMediaUrl(parsed: URL): string | undefined {
  const isLocalMinio = parsed.hostname === LOCAL_MINIO_HOSTNAME && parsed.port === LOCAL_MINIO_PORT;
  if (!isLocalMinio || !parsed.pathname.startsWith(`${MEDIA_BUCKET_PREFIX}/`)) {
    return undefined;
  }
  return `${MEDIA_FILES_PREFIX}${parsed.pathname.slice(MEDIA_BUCKET_PREFIX.length)}`;
}

export function resolveDisplayAvatarUrl(rawUrl: string | null | undefined, fallback: string): string {
  const trimmed = rawUrl?.trim() ?? '';
  if (trimmed.length === 0) {
    return fallback;
  }
  try {
    return toStableMediaUrl(new URL(trimmed)) ?? trimmed;
  } catch {
    return trimmed;
  }
}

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
    bio: dto.bio !== undefined && dto.bio !== null ? dto.bio : base.bio,
    avatarUrl: resolveDisplayAvatarUrl(dto.avatarUrl, base.avatarUrl),
    activeTemplateId: dto.themeId !== undefined ? resolveTemplateId(dto.themeId) : base.activeTemplateId,
    hideBranding: dto.hideBranding ?? base.hideBranding,
    status: dto.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
  };
}

export function toSocialChannelItem(link: SocialLinkDto): SocialChannelItem {
  const label = SOCIAL_PLATFORM_LABELS[link.platform] ?? link.platform;
  return {
    platformName: label,
    handleLabel: link.url,
    redirectSlug: link.url,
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
    avatarUrl: resolveDisplayAvatarUrl(dto.avatarUrl, EMPTY_REAL_PROFILE_BASE.avatarUrl),
    status: 'ACTIVE',
    activeTemplateId: resolveTemplateId(dto.themeId),
    hideBranding: dto.hideBranding,
  };
  const customBlocks: readonly BioLinkNode[] = (dto.blocks ?? [])
    .filter((block) => block.active)
    .map((block) => toPublicBlockNode(block))
    .filter((node): node is BioLinkNode => node !== undefined);
  const linkNodes = dto.links.map((item) => toBioLinkNode(item));
  const combined = [...customBlocks, ...linkNodes];
  const socialLinks = dto.socialLinks ?? [];
  const nodes =
    socialLinks.length > 0
      ? [
          ...combined,
          {
            id: `soc-${dto.id}`,
            kind: 'SOCIAL_GROUP' as const,
            title: 'Redes sociales',
            channels: socialLinks.map(toSocialChannelItem),
            position: combined.length + 1,
            isActive: true,
          },
        ]
      : combined;
  return { profile, nodes };
}
