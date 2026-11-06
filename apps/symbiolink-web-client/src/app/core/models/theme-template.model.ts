export type TemplateId = 'minimal' | 'dark' | 'creator' | 'professional';

export const DEFAULT_TEMPLATE_ID: TemplateId = 'minimal';

export type TemplateCategory = 'MINIMAL' | 'DARK' | 'CREATOR' | 'PROFESSIONAL';

export type TemplateCategoryFilter = 'ALL' | TemplateCategory;

export const TEMPLATE_CATEGORY_TABS: readonly { readonly id: TemplateCategoryFilter; readonly label: string }[] = [
  { id: 'ALL', label: 'Todos los temas' },
  { id: 'MINIMAL', label: 'Minimal' },
  { id: 'DARK', label: 'Dark' },
  { id: 'CREATOR', label: 'Creator' },
  { id: 'PROFESSIONAL', label: 'Professional' },
];

export function isTemplateCategoryFilter(value: string): value is TemplateCategoryFilter {
  return TEMPLATE_CATEGORY_TABS.some((tab) => tab.id === value);
}

/** Estado de un tema para la cuenta actual: aplicado, aplicable o bloqueado por el plan. */
export type TemplateAvailability = 'active' | 'available' | 'locked';

export type ButtonVariant = 'SOLID' | 'OUTLINE' | 'SOFT' | 'GHOST';

export type AnimationType = 'NONE' | 'PULSE' | 'FADE' | 'BOUNCE' | 'SHIMMER';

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
  readonly type: 'IMAGE' | 'VIDEO' | 'GRADIENT';
  readonly url: string;
  readonly opacity: number;
  readonly blur: number;
}

export interface TemplateTokens {
  readonly global: GlobalTokens;
  readonly card: CardTokens;
  readonly button: ButtonTokens;
  readonly avatar: AvatarTokens;
  readonly animation: AnimationTokens;
  readonly backgroundMedia: BackgroundMediaTokens | undefined;
  readonly customCssVariables: Readonly<Record<string, string>>;
}

export interface ThemeTemplate {
  readonly id: TemplateId;
  readonly studioAlias: string;
  readonly name: string;
  readonly description: string;
  readonly category: TemplateCategory;
  readonly isPremium: boolean;
  readonly active: boolean;
  readonly version: number;
  readonly previewImageUrl: string;
  readonly tokens: TemplateTokens;
}
