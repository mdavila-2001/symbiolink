import { PlanCode } from './view-state.model';

export type TemplateId = 'minimal' | 'dark' | 'creator' | 'professional';

export type TemplateCategory = 'MINIMAL' | 'DARK' | 'CREATOR' | 'PROFESSIONAL';

export type TemplateCategoryFilter = 'ALL' | TemplateCategory;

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

export const DEFAULT_TEMPLATE_ID: TemplateId = 'minimal';

export interface TemplateCategoryTab {
  readonly id: TemplateCategoryFilter;
  readonly label: string;
}

export const TEMPLATE_CATEGORY_TABS: readonly TemplateCategoryTab[] = [
  { id: 'ALL', label: 'Todos los temas' },
  { id: 'MINIMAL', label: 'Minimal' },
  { id: 'DARK', label: 'Dark' },
  { id: 'CREATOR', label: 'Creator' },
  { id: 'PROFESSIONAL', label: 'Professional' },
];

export function isTemplateCategoryFilter(value: string): value is TemplateCategoryFilter {
  return TEMPLATE_CATEGORY_TABS.some((tab) => tab.id === value);
}

export type TemplateAvailability = 'active' | 'available' | 'locked';

export function templateAvailabilityFor(
  theme: ThemeTemplate,
  activeId: TemplateId,
  plan: PlanCode,
): TemplateAvailability {
  if (theme.id === activeId) {
    return 'active';
  }
  return theme.isPremium && plan === 'BASICO' ? 'locked' : 'available';
}

/** Proyección pura de los tokens del catálogo a las variables `--theme-*` de la Zona A. */
export function toThemeCssVariables(tokens: TemplateTokens): Readonly<Record<string, string>> {
  return {
    '--theme-bg': tokens.global.backgroundColor,
    '--theme-ink': tokens.global.textColor,
    '--theme-accent': tokens.global.accentColor,
    '--theme-font': tokens.global.fontFamily,
    '--theme-card-bg': tokens.card.backgroundColor,
    '--theme-card-ink': tokens.card.textColor,
    '--theme-card-radius': tokens.card.borderRadius,
    '--theme-btn-bg': tokens.button.backgroundColor,
    '--theme-btn-ink': tokens.button.textColor,
    '--theme-btn-hover-bg': tokens.button.hoverBackgroundColor,
    '--theme-btn-hover-ink': tokens.button.hoverTextColor,
    '--theme-btn-radius': tokens.button.borderRadius,
    '--theme-avatar-radius': tokens.avatar.borderRadius,
    '--theme-avatar-border': tokens.avatar.borderColor,
  };
}
