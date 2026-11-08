export const TEMPLATE_CATEGORIES = [
  'MINIMAL',
  'DARK',
  'CREATOR',
  'PROFESSIONAL',
] as const;
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number];

export const BUTTON_VARIANTS = ['SOLID', 'OUTLINE', 'SOFT', 'GHOST'] as const;
export type ButtonVariant = (typeof BUTTON_VARIANTS)[number];

export const ANIMATION_TYPES = [
  'NONE',
  'PULSE',
  'FADE',
  'BOUNCE',
  'SHIMMER',
] as const;
export type AnimationType = (typeof ANIMATION_TYPES)[number];

export const BACKGROUND_MEDIA_TYPES = ['IMAGE', 'VIDEO', 'GRADIENT'] as const;
export type BackgroundMediaType = (typeof BACKGROUND_MEDIA_TYPES)[number];

export interface GlobalTokens {
  readonly fontFamily: string;
  readonly backgroundColor: string;
  readonly textColor: string;
  readonly accentColor: string;
}

export interface CardTokens {
  readonly backgroundColor: string;
  readonly textColor: string;
  readonly borderWidth: string;
  readonly borderColor: string;
  readonly borderRadius: string;
  readonly shadow: string;
}

export interface ButtonTokens {
  readonly variant: ButtonVariant;
  readonly backgroundColor: string;
  readonly textColor: string;
  readonly borderColor: string;
  readonly borderWidth: string;
  readonly borderRadius: string;
  readonly hoverBackgroundColor: string;
  readonly hoverTextColor: string;
  readonly hoverBorderColor: string;
  readonly hoverScale: number;
}

export interface AvatarTokens {
  readonly borderRadius: string;
  readonly borderWidth: string;
  readonly borderColor: string;
}

export interface AnimationTokens {
  readonly enabled: boolean;
  readonly type: AnimationType;
  readonly durationMs: number;
}

export interface BackgroundMediaTokens {
  readonly type: BackgroundMediaType;
  readonly url: string;
  readonly opacity: number;
  readonly blur: number;
}

export interface DesignTokens {
  readonly global: GlobalTokens;
  readonly card: CardTokens;
  readonly button: ButtonTokens;
  readonly avatar: AvatarTokens;
  readonly animation: AnimationTokens;
  readonly backgroundMedia?: BackgroundMediaTokens;
  readonly customCssVariables: Readonly<Record<string, string>>;
}
