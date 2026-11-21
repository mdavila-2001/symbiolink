import { PlanCode } from './view-state.model';
import { TemplateId, type TemplateTokens } from './theme-template.model';

export type ProfileId = string;
export type LinkId = string;

export type ProfileLifecycleStatus = 'ACTIVE' | 'SUSPENDED';

export interface AccountQuotaSummary {
  readonly planCode: PlanCode;
  readonly usedProfiles: number;
  readonly maxProfiles: number;
  readonly usedActiveLinks: number;
  readonly maxActiveLinks: number;
  readonly maxCustomTemplates?: number;
  readonly monthlyPriceLabel: string;
}

export interface UserProfileSummary {
  readonly id: ProfileId;
  readonly accountId: string;
  readonly username: string;
  readonly displayName: string;
  readonly roleTitle: string;
  readonly bio: string;
  readonly avatarUrl: string;
  readonly locationLabel: string;
  readonly status: ProfileLifecycleStatus;
  readonly activeTemplateId: TemplateId;
  readonly customTemplateId?: string | null;
  readonly customTokens?: TemplateTokens | null;
  readonly hideBranding?: boolean;
  readonly totalViews: number;
  readonly totalClicks: number;
}

export interface SectionDividerNode {
  readonly id: LinkId;
  readonly kind: 'SECTION';
  readonly title: string;
  readonly body?: string;
  readonly position: number;
  readonly isActive: boolean;
}

export interface StandardLinkNode {
  readonly id: LinkId;
  readonly kind: 'LINK';
  readonly title: string;
  readonly subtitle: string;
  readonly targetUrl: string;
  readonly redirectSlug: string;
  readonly actionLabel: string;
  readonly position: number;
  readonly isActive: boolean;
  readonly isQuotaLocked: boolean;
  readonly clicksCount: number;
  readonly scheduleLabel: string | undefined;
  readonly scheduleStart?: string | null;
  readonly scheduleEnd?: string | null;
  readonly sourceCode?: string | null;
  readonly iconKey?: string | null;
  readonly iconUrl?: string | null;
}

export interface MediaEmbedNode {
  readonly id: LinkId;
  readonly kind: 'MEDIA_EMBED';
  readonly title: string;
  readonly episodeLabel: string;
  readonly durationLabel: string;
  readonly redirectSlug: string;
  readonly imageUrl?: string;
  readonly altText?: string;
  readonly linkUrl?: string;
  readonly position: number;
  readonly isActive: boolean;
}

export interface ContactBlockNode {
  readonly id: LinkId;
  readonly kind: 'CONTACT';
  readonly title: string;
  readonly email?: string;
  readonly phone?: string;
  readonly location?: string;
  readonly website?: string;
  readonly position: number;
  readonly isActive: boolean;
}

export interface SocialChannelItem {
  readonly id?: string;
  readonly platformName: string;
  readonly handleLabel: string;
  readonly redirectSlug: string;
  readonly sourceCode?: string;
  readonly iconKey?: string;
  readonly iconUrl?: string;
  readonly brandColor?: string;
}

export interface SocialGroupNode {
  readonly id: LinkId;
  readonly kind: 'SOCIAL_GROUP';
  readonly title: string;
  readonly channels: readonly SocialChannelItem[];
  readonly position: number;
  readonly isActive: boolean;
}

export type DividerStyle = 'SOLID' | 'DASHED' | 'SPACE';

export interface DividerNode {
  readonly id: LinkId;
  readonly kind: 'DIVIDER';
  readonly title: string;
  readonly style: DividerStyle;
  readonly label?: string;
  readonly spacingPx: number;
  readonly position: number;
  readonly isActive: boolean;
}

export type BioLinkNode =
  | SectionDividerNode
  | StandardLinkNode
  | MediaEmbedNode
  | ContactBlockNode
  | SocialGroupNode
  | DividerNode;

export interface PublicProfileReadModel {
  readonly profile: UserProfileSummary;
  readonly nodes: readonly BioLinkNode[];
}

export interface RegisterCredentialsCommand {
  readonly email: string;
  readonly password: string;
  readonly username: string;
  readonly displayName: string;
  readonly bio?: string;
  readonly avatarFile?: File;
}

export interface LoginCredentialsCommand {
  readonly email: string;
  readonly password: string;
}

export interface CreateLinkCommand {
  readonly title: string;
  readonly subtitle: string;
  readonly targetUrl: string;
  readonly sourceCode?: string | null;
  readonly iconKey?: string | null;
}

export interface UpdateLinkCommand {
  readonly id: LinkId;
  readonly title: string;
  readonly subtitle: string;
  readonly targetUrl: string;
  readonly sourceCode?: string | null;
  readonly iconKey?: string | null;
}

export interface ScheduleLinkCommand {
  readonly id: LinkId;
  readonly scheduleStart: string | null;
  readonly scheduleEnd: string | null;
}

export function asSectionDivider(node: BioLinkNode): SectionDividerNode | undefined {
  return node.kind === 'SECTION' ? node : undefined;
}

export function asStandardLink(node: BioLinkNode): StandardLinkNode | undefined {
  return node.kind === 'LINK' ? node : undefined;
}

export function asMediaEmbed(node: BioLinkNode): MediaEmbedNode | undefined {
  return node.kind === 'MEDIA_EMBED' ? node : undefined;
}

export function asContactBlock(node: BioLinkNode): ContactBlockNode | undefined {
  return node.kind === 'CONTACT' ? node : undefined;
}

export function asSocialGroup(node: BioLinkNode): SocialGroupNode | undefined {
  return node.kind === 'SOCIAL_GROUP' ? node : undefined;
}

export function asDividerBlock(node: BioLinkNode): DividerNode | undefined {
  return node.kind === 'DIVIDER' ? node : undefined;
}
