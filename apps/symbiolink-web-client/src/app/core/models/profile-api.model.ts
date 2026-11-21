import type { BioLinkNode, PublicProfileReadModel, SocialChannelItem, UserProfileSummary } from './bio-link.model';
import { toPublicBlockNode, type ContentBlockDto } from './blocks-api.model';
import { toBioLinkNode, type LinkApiResponse } from './links-api.model';
import { DEFAULT_TEMPLATE_ID, type TemplateId, type TemplateTokens } from './theme-template.model';

export const LINK_SOURCE_CATEGORIES = [
  'SOCIAL',
  'PORTFOLIO',
  'DEV',
  'MUSIC',
  'DESIGN',
  'VIDEO',
  'MESSAGING',
  'OTHER',
] as const;

export type LinkSourceCategory = (typeof LINK_SOURCE_CATEGORIES)[number];

export const MAX_SOCIAL_LINKS = 8;

export interface LinkSourceDto {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly category: LinkSourceCategory;
  readonly iconKey: string;
  readonly iconUrl?: string | null;
  readonly baseUrl: string;
  readonly urlPlaceholder: string;
  readonly brandColor?: string | null;
  readonly active: boolean;
  readonly sortOrder: number;
  readonly createdAt?: string;
  readonly updatedAt?: string;
}

export interface CreateLinkSourceRequest {
  readonly code: string;
  readonly name: string;
  readonly category: LinkSourceCategory;
  readonly iconKey: string;
  readonly iconUrl?: string | null;
  readonly baseUrl: string;
  readonly urlPlaceholder: string;
  readonly brandColor?: string | null;
  readonly sortOrder: number;
}

export interface UpdateLinkSourceRequest {
  readonly name?: string;
  readonly category?: LinkSourceCategory;
  readonly iconKey?: string;
  readonly iconUrl?: string | null;
  readonly baseUrl?: string;
  readonly urlPlaceholder?: string;
  readonly brandColor?: string | null;
  readonly active?: boolean;
  readonly sortOrder?: number;
}

export const LINK_SOURCE_CATEGORY_LABELS: Readonly<Record<LinkSourceCategory, string>> = {
  SOCIAL: 'Redes sociales',
  PORTFOLIO: 'Portafolio y carrera',
  DEV: 'Desarrollo',
  MUSIC: 'Música y audio',
  DESIGN: 'Diseño',
  VIDEO: 'Video y streaming',
  MESSAGING: 'Mensajería',
  OTHER: 'Otros enlaces',
};

const SOURCE_CODE_FALLBACK_NAMES: Readonly<Record<string, string>> = {
  facebook: 'Facebook',
  github: 'GitHub',
  portfolio: 'Portafolio',
  spotify: 'Spotify',
  behance: 'Behance',
  youtube: 'YouTube',
  snapchat: 'Snapchat',
  x: 'X (Twitter)',
  instagram: 'Instagram',
  tiktok: 'TikTok',
  linkedin: 'LinkedIn',
  twitch: 'Twitch',
  whatsapp: 'WhatsApp',
  discord: 'Discord',
  dribbble: 'Dribbble',
  website: 'Sitio Web',
};

/** Fallback local alineado al seed inicial de ms-profile mientras carga el catálogo en BD. */
export const DEFAULT_CATALOG_LINK_SOURCES: readonly LinkSourceDto[] = [
  { id: 'seed-facebook', code: 'facebook', name: 'Facebook', category: 'SOCIAL', iconKey: 'facebook', baseUrl: 'https://facebook.com/', urlPlaceholder: 'https://facebook.com/tu-pagina', brandColor: '#1877F2', active: true, sortOrder: 10 },
  { id: 'seed-github', code: 'github', name: 'GitHub', category: 'DEV', iconKey: 'github', baseUrl: 'https://github.com/', urlPlaceholder: 'https://github.com/tu-usuario', brandColor: '#181717', active: true, sortOrder: 20 },
  { id: 'seed-portfolio', code: 'portfolio', name: 'Portafolio', category: 'PORTFOLIO', iconKey: 'briefcase', baseUrl: 'https://', urlPlaceholder: 'https://tu-portafolio.dev', brandColor: '#0F766E', active: true, sortOrder: 30 },
  { id: 'seed-spotify', code: 'spotify', name: 'Spotify', category: 'MUSIC', iconKey: 'spotify', baseUrl: 'https://open.spotify.com/', urlPlaceholder: 'https://open.spotify.com/artist/tu-id', brandColor: '#1DB954', active: true, sortOrder: 40 },
  { id: 'seed-behance', code: 'behance', name: 'Behance', category: 'DESIGN', iconKey: 'behance', baseUrl: 'https://www.behance.net/', urlPlaceholder: 'https://www.behance.net/tu-perfil', brandColor: '#1769FF', active: true, sortOrder: 50 },
  { id: 'seed-youtube', code: 'youtube', name: 'YouTube', category: 'VIDEO', iconKey: 'youtube', baseUrl: 'https://youtube.com/', urlPlaceholder: 'https://youtube.com/@tu-canal', brandColor: '#FF0000', active: true, sortOrder: 60 },
  { id: 'seed-snapchat', code: 'snapchat', name: 'Snapchat', category: 'SOCIAL', iconKey: 'snapchat', baseUrl: 'https://snapchat.com/add/', urlPlaceholder: 'https://snapchat.com/add/tu-usuario', brandColor: '#FFFC00', active: true, sortOrder: 70 },
  { id: 'seed-x', code: 'x', name: 'X (Twitter)', category: 'SOCIAL', iconKey: 'x', baseUrl: 'https://x.com/', urlPlaceholder: 'https://x.com/tu-usuario', brandColor: '#111827', active: true, sortOrder: 80 },
  { id: 'seed-instagram', code: 'instagram', name: 'Instagram', category: 'SOCIAL', iconKey: 'instagram', baseUrl: 'https://instagram.com/', urlPlaceholder: 'https://instagram.com/tu-usuario', brandColor: '#E4405F', active: true, sortOrder: 90 },
  { id: 'seed-tiktok', code: 'tiktok', name: 'TikTok', category: 'VIDEO', iconKey: 'tiktok', baseUrl: 'https://www.tiktok.com/@', urlPlaceholder: 'https://www.tiktok.com/@tu-usuario', brandColor: '#111827', active: true, sortOrder: 100 },
  { id: 'seed-linkedin', code: 'linkedin', name: 'LinkedIn', category: 'PORTFOLIO', iconKey: 'linkedin', baseUrl: 'https://www.linkedin.com/in/', urlPlaceholder: 'https://www.linkedin.com/in/tu-perfil', brandColor: '#0A66C2', active: true, sortOrder: 110 },
  { id: 'seed-twitch', code: 'twitch', name: 'Twitch', category: 'VIDEO', iconKey: 'twitch', baseUrl: 'https://twitch.tv/', urlPlaceholder: 'https://twitch.tv/tu-canal', brandColor: '#9146FF', active: true, sortOrder: 120 },
  { id: 'seed-whatsapp', code: 'whatsapp', name: 'WhatsApp', category: 'MESSAGING', iconKey: 'whatsapp', baseUrl: 'https://wa.me/', urlPlaceholder: 'https://wa.me/59170000000', brandColor: '#25D366', active: true, sortOrder: 130 },
  { id: 'seed-discord', code: 'discord', name: 'Discord', category: 'MESSAGING', iconKey: 'discord', baseUrl: 'https://discord.gg/', urlPlaceholder: 'https://discord.gg/tu-servidor', brandColor: '#5865F2', active: true, sortOrder: 140 },
  { id: 'seed-dribbble', code: 'dribbble', name: 'Dribbble', category: 'DESIGN', iconKey: 'dribbble', baseUrl: 'https://dribbble.com/', urlPlaceholder: 'https://dribbble.com/tu-usuario', brandColor: '#EA4C89', active: true, sortOrder: 150 },
  { id: 'seed-website', code: 'website', name: 'Sitio Web', category: 'OTHER', iconKey: 'globe', baseUrl: 'https://', urlPlaceholder: 'https://tu-sitio.com', brandColor: '#2563EB', active: true, sortOrder: 160 },
];

export function resolveSourceLabel(code: string): string {
  const normalized = code.trim().toLowerCase();
  return SOURCE_CODE_FALLBACK_NAMES[normalized] ?? code;
}

export interface SocialLinkDto {
  readonly id?: string;
  readonly platform: string;
  readonly sourceCode?: string;
  readonly url: string;
  readonly redirectSlug?: string;
  readonly sourceName?: string | null;
  readonly iconKey?: string | null;
  readonly iconUrl?: string | null;
  readonly brandColor?: string | null;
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
  readonly customTemplateId?: string | null;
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
  readonly customTemplateId?: string | null;
  readonly customTokens?: TemplateTokens | null;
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
    customTemplateId:
      dto.customTemplateId !== undefined ? dto.customTemplateId : (base.customTemplateId ?? null),
    hideBranding: dto.hideBranding ?? base.hideBranding,
    status: dto.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
  };
}

export function toSocialChannelItem(link: SocialLinkDto): SocialChannelItem {
  const code = link.sourceCode ?? link.platform;
  const matched = DEFAULT_CATALOG_LINK_SOURCES.find((item) => item.code === code.toLowerCase());
  const label = link.sourceName ?? matched?.name ?? resolveSourceLabel(code);
  const resolvedIconKey = link.iconKey ?? matched?.iconKey ?? code;
  const resolvedIconUrl = link.iconUrl ?? matched?.iconUrl ?? undefined;
  const resolvedBrandColor = link.brandColor ?? matched?.brandColor ?? undefined;
  const redirectSlug = link.redirectSlug ?? (link.id ? `/go/${link.id}` : link.url);
  return {
    ...(link.id ? { id: link.id } : {}),
    platformName: label,
    handleLabel: link.url,
    redirectSlug,
    sourceCode: code,
    iconKey: resolvedIconKey,
    ...(resolvedIconUrl ? { iconUrl: resolvedIconUrl } : {}),
    ...(resolvedBrandColor ? { brandColor: resolvedBrandColor } : {}),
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
    ...(dto.customTemplateId !== undefined ? { customTemplateId: dto.customTemplateId } : {}),
    ...(dto.customTokens !== undefined ? { customTokens: dto.customTokens } : {}),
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
