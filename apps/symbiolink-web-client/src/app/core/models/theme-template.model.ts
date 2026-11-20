import { PlanCode } from './view-state.model';

export const FOUNDATIONAL_TEMPLATE_IDS = [
  'minimal',
  'dark',
  'creator',
  'professional',
] as const;

export type FoundationalTemplateId = (typeof FOUNDATIONAL_TEMPLATE_IDS)[number];
export type TemplateId = string;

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

const UNSAFE_CSS_VALUE_PATTERN = /[;{}]|javascript:|expression\(|@import/i;

export function sanitizeCssTokenValue(raw: string | undefined, fallback: string): string {
  if (raw === undefined) {
    return fallback;
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0 || UNSAFE_CSS_VALUE_PATTERN.test(trimmed)) {
    return fallback;
  }
  return trimmed;
}

/** Proyección pura de los tokens del catálogo a las variables `--theme-*` de la Zona A. */
export function toThemeCssVariables(tokens: TemplateTokens): Readonly<Record<string, string>> {
  return {
    '--theme-bg': sanitizeCssTokenValue(tokens.global.backgroundColor, '#FFFFFF'),
    '--theme-ink': sanitizeCssTokenValue(tokens.global.textColor, '#111827'),
    '--theme-accent': sanitizeCssTokenValue(tokens.global.accentColor, '#2563EB'),
    '--theme-font': sanitizeCssTokenValue(tokens.global.fontFamily, 'Inter, sans-serif'),
    '--theme-card-bg': sanitizeCssTokenValue(tokens.card.backgroundColor, '#F3F4F6'),
    '--theme-card-ink': sanitizeCssTokenValue(tokens.card.textColor, '#111827'),
    '--theme-card-border': sanitizeCssTokenValue(tokens.card.borderColor, '#E5E7EB'),
    '--theme-card-shadow': sanitizeCssTokenValue(tokens.card.shadow, 'none'),
    '--theme-card-radius': sanitizeCssTokenValue(tokens.card.borderRadius, '12px'),
    '--theme-btn-bg': sanitizeCssTokenValue(tokens.button.backgroundColor, '#111827'),
    '--theme-btn-ink': sanitizeCssTokenValue(tokens.button.textColor, '#FFFFFF'),
    '--theme-btn-border': sanitizeCssTokenValue(tokens.button.borderColor, '#111827'),
    '--theme-btn-hover-bg': sanitizeCssTokenValue(tokens.button.hoverBackgroundColor, '#1F2937'),
    '--theme-btn-hover-ink': sanitizeCssTokenValue(tokens.button.hoverTextColor, '#FFFFFF'),
    '--theme-btn-radius': sanitizeCssTokenValue(tokens.button.borderRadius, '8px'),
    '--theme-avatar-radius': sanitizeCssTokenValue(tokens.avatar.borderRadius, '9999px'),
    '--theme-avatar-border': sanitizeCssTokenValue(tokens.avatar.borderColor, '#E5E7EB'),
  };
}
