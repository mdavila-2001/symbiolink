import { PlanCode } from './view-state.model';
import { TemplateId } from './theme-template.model';

export type ProfileId = string;
export type LinkId = string;

export type ProfileLifecycleStatus = 'ACTIVE' | 'SUSPENDED';

export interface AccountQuotaSummary {
  readonly planCode: PlanCode;
  readonly usedProfiles: number;
  readonly maxProfiles: number;
  readonly usedActiveLinks: number;
  readonly maxActiveLinks: number;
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
  readonly hideBranding?: boolean;
  readonly totalViews: number;
  readonly totalClicks: number;
}

export interface SectionDividerNode {
  readonly id: LinkId;
  readonly kind: 'SECTION';
  readonly title: string;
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
}

export interface MediaEmbedNode {
  readonly id: LinkId;
  readonly kind: 'MEDIA_EMBED';
  readonly title: string;
  readonly episodeLabel: string;
  readonly durationLabel: string;
  readonly redirectSlug: string;
  readonly position: number;
  readonly isActive: boolean;
}

export interface SocialChannelItem {
  readonly platformName: string;
  readonly handleLabel: string;
  readonly redirectSlug: string;
}

export interface SocialGroupNode {
  readonly id: LinkId;
  readonly kind: 'SOCIAL_GROUP';
  readonly title: string;
  readonly channels: readonly SocialChannelItem[];
  readonly position: number;
  readonly isActive: boolean;
}

export type BioLinkNode = SectionDividerNode | StandardLinkNode | MediaEmbedNode | SocialGroupNode;

export interface PublicProfileReadModel {
  readonly profile: UserProfileSummary;
  readonly nodes: readonly BioLinkNode[];
}

export interface RegisterCredentialsCommand {
  readonly email: string;
  readonly password: string;
  readonly username: string;
  readonly displayName: string;
}

export interface LoginCredentialsCommand {
  readonly email: string;
  readonly password: string;
}

export interface CreateLinkCommand {
  readonly title: string;
  readonly subtitle: string;
  readonly targetUrl: string;
}

export interface UpdateLinkCommand {
  readonly id: LinkId;
  readonly title: string;
  readonly subtitle: string;
  readonly targetUrl: string;
}

export interface ScheduleLinkCommand {
  readonly id: LinkId;
  readonly scheduleStart: string | null;
  readonly scheduleEnd: string | null;
}

export function asStandardLink(node: BioLinkNode): StandardLinkNode | undefined {
  return node.kind === 'LINK' ? node : undefined;
}

export function asMediaEmbed(node: BioLinkNode): MediaEmbedNode | undefined {
  return node.kind === 'MEDIA_EMBED' ? node : undefined;
}

export function asSocialGroup(node: BioLinkNode): SocialGroupNode | undefined {
  return node.kind === 'SOCIAL_GROUP' ? node : undefined;
}
