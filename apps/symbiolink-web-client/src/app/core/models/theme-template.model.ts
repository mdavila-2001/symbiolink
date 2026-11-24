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

export const STUDIO_FONT_OPTIONS: readonly string[] = [
  'Inter, sans-serif',
  'Plus Jakarta Sans, sans-serif',
  'Merriweather, serif',
  'Space Grotesk, sans-serif',
  'JetBrains Mono, monospace',
];

export const BUTTON_VARIANTS: readonly ButtonVariant[] = ['SOLID', 'OUTLINE', 'SOFT', 'GHOST'];
export const ANIMATION_TYPES: readonly AnimationType[] = ['NONE', 'FADE', 'PULSE', 'BOUNCE', 'SHIMMER'];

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

const FILTER_ALL = 'ALL' as const;
const DEFAULT_FONT_LABEL = 'Sans-serif';

export type ThemeToneFilter = typeof FILTER_ALL | 'LIGHT' | 'DARK';
export type ThemePlanFilter = typeof FILTER_ALL | 'FREE' | 'PRO';

export interface ThemeFilterOption<T extends string> {
  readonly id: T;
  readonly label: string;
}

export interface ThemeFilterCriteria {
  readonly category: TemplateCategoryFilter;
  readonly tone: ThemeToneFilter;
  readonly plan: ThemePlanFilter;
  readonly query: string;
}

export const THEME_TONE_FILTER_OPTIONS: readonly ThemeFilterOption<ThemeToneFilter>[] = [
  { id: FILTER_ALL, label: 'Todos los tonos' },
  { id: 'LIGHT', label: 'Claros' },
  { id: 'DARK', label: 'Oscuros' },
];

export const THEME_PLAN_FILTER_OPTIONS: readonly ThemeFilterOption<ThemePlanFilter>[] = [
  { id: FILTER_ALL, label: 'Todos los planes' },
  { id: 'FREE', label: 'Incluido en Básico' },
  { id: 'PRO', label: 'Plan Pro' },
];

export const TEMPLATE_CATEGORY_TABS: readonly TemplateCategoryTab[] = [
  { id: FILTER_ALL, label: 'Todos los temas' },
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

const SAFE_BG_URL_PATTERN = /^(https:\/\/|\/api\/v1\/media\/files\/)/i;
const SAFE_GRADIENT_PATTERN = /^(linear-gradient|radial-gradient|conic-gradient)\(/i;
const SAFE_CUSTOM_VAR_NAME_PATTERN = /^--(theme|sl)-[a-z0-9-]+$/i;

function resolveButtonBgVar(tokens: ButtonTokens, safeBg: string): string {
  if (tokens.variant === 'OUTLINE' || tokens.variant === 'GHOST') {
    return 'transparent';
  }
  if (tokens.variant === 'SOFT') {
    return `color-mix(in srgb, ${safeBg} 16%, transparent)`;
  }
  return safeBg;
}

function isLightHexColor(hex: string): boolean {
  const clean = hex.trim();
  if (!/^#[0-9a-f]{6}$/i.test(clean)) {
    return false;
  }
  const r = parseInt(clean.slice(1, 3), 16);
  const g = parseInt(clean.slice(3, 5), 16);
  const b = parseInt(clean.slice(5, 7), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 >= 150;
}

/** Clasifica un tema por la luminancia de su fondo global para filtrado Claro/Oscuro. */
export function resolveThemeTone(theme: ThemeTemplate): 'LIGHT' | 'DARK' {
  return isLightHexColor(theme.tokens.global.backgroundColor) ? 'LIGHT' : 'DARK';
}

/** Nombre primario legible de la familia tipográfica configurada en el tema. */
export function formatThemeFontLabel(fontFamily: string): string {
  const primary = fontFamily.split(',')[0]?.trim().replace(/['"]/g, '') ?? '';
  return primary.length > 0 ? primary : DEFAULT_FONT_LABEL;
}

function matchesPlanFilter(theme: ThemeTemplate, plan: ThemePlanFilter): boolean {
  if (plan === FILTER_ALL) {
    return true;
  }
  return plan === 'PRO' ? theme.isPremium : !theme.isPremium;
}

function matchesSearchQuery(theme: ThemeTemplate, rawQuery: string): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (query.length === 0) {
    return true;
  }
  const fields = [
    theme.name,
    theme.studioAlias,
    theme.description,
    theme.category,
    formatThemeFontLabel(theme.tokens.global.fontFamily),
  ];
  return fields.some((field) => field.toLowerCase().includes(query));
}

/** Evalúa si una plantilla satisface categoría, tono claro/oscuro, plan y término de búsqueda. */
export function matchesThemeFilters(
  theme: ThemeTemplate,
  criteria: ThemeFilterCriteria,
): boolean {
  if (criteria.category !== FILTER_ALL && theme.category !== criteria.category) {
    return false;
  }
  if (criteria.tone !== FILTER_ALL && resolveThemeTone(theme) !== criteria.tone) {
    return false;
  }
  if (!matchesPlanFilter(theme, criteria.plan)) {
    return false;
  }
  return matchesSearchQuery(theme, criteria.query);
}

function resolveButtonInkVar(
  tokens: ButtonTokens,
  safeBg: string,
  safeInk: string,
  surfaceBg: string,
): string {
  const isTransparentVariant =
    tokens.variant === 'SOFT' || tokens.variant === 'OUTLINE' || tokens.variant === 'GHOST';
  if (isTransparentVariant && safeInk.toUpperCase() === '#FFFFFF' && isLightHexColor(surfaceBg)) {
    return safeBg;
  }
  return safeInk;
}

function resolveBackgroundMediaVar(media: BackgroundMediaTokens | undefined): string {
  if (!media?.url) {
    return 'none';
  }
  const clean = sanitizeCssTokenValue(media.url, '');
  if (!clean) {
    return 'none';
  }
  if (media.type === 'GRADIENT' && SAFE_GRADIENT_PATTERN.test(clean)) {
    return clean;
  }
  if (media.type === 'IMAGE' && SAFE_BG_URL_PATTERN.test(clean)) {
    return `url("${clean.replace(/"/g, '')}")`;
  }
  return 'none';
}

function resolveHoverScale(rawScale: number | undefined): string {
  if (typeof rawScale !== 'number' || !Number.isFinite(rawScale)) {
    return '1';
  }
  return String(Math.min(1.06, Math.max(0.95, rawScale)));
}

function resolveCustomCssVars(customVars: Readonly<Record<string, string>> | undefined): Record<string, string> {
  if (!customVars) {
    return {};
  }
  const result: Record<string, string> = {};
  for (const [key, rawValue] of Object.entries(customVars)) {
    if (!SAFE_CUSTOM_VAR_NAME_PATTERN.test(key)) {
      continue;
    }
    const clean = sanitizeCssTokenValue(rawValue, '');
    if (clean) {
      result[key] = clean;
    }
  }
  return result;
}

/** Proyección pura de los tokens del catálogo a las variables `--theme-*` de la Zona A. */
export function toThemeCssVariables(tokens: TemplateTokens): Readonly<Record<string, string>> {
  const bg = sanitizeCssTokenValue(tokens.global.backgroundColor, '#FFFFFF');
  const ink = sanitizeCssTokenValue(tokens.global.textColor, '#111827');
  const btnBg = sanitizeCssTokenValue(tokens.button.backgroundColor, '#111827');
  const btnInk = sanitizeCssTokenValue(tokens.button.textColor, '#FFFFFF');
  const btnBorder = sanitizeCssTokenValue(tokens.button.borderColor, '#111827');
  const media = tokens.backgroundMedia;
  const cardBg = sanitizeCssTokenValue(tokens.card.backgroundColor, '#F3F4F6');
  const durationMs = tokens.animation.enabled
    ? Math.min(2000, Math.max(0, Math.round(tokens.animation.durationMs)))
    : 0;
  return {
    '--theme-bg': bg,
    '--theme-ink': ink,
    '--theme-ink-muted': `color-mix(in srgb, ${ink} 72%, ${bg})`,
    '--theme-accent': sanitizeCssTokenValue(tokens.global.accentColor, '#2563EB'),
    '--theme-font': sanitizeCssTokenValue(tokens.global.fontFamily, 'Inter, sans-serif'),
    '--theme-card-bg': cardBg,
    '--theme-card-ink': sanitizeCssTokenValue(tokens.card.textColor, '#111827'),
    '--theme-card-border-width': sanitizeCssTokenValue(tokens.card.borderWidth, '1px'),
    '--theme-card-border': sanitizeCssTokenValue(tokens.card.borderColor, '#E5E7EB'),
    '--theme-card-shadow': sanitizeCssTokenValue(tokens.card.shadow, 'none'),
    '--theme-card-radius': sanitizeCssTokenValue(tokens.card.borderRadius, '12px'),
    '--theme-btn-bg': resolveButtonBgVar(tokens.button, btnBg),
    '--theme-btn-ink': resolveButtonInkVar(tokens.button, btnBg, btnInk, cardBg),
    '--theme-btn-border-width':
      tokens.button.variant === 'GHOST' ? '0px' : sanitizeCssTokenValue(tokens.button.borderWidth, '1px'),
    '--theme-btn-border': tokens.button.variant === 'GHOST' ? 'transparent' : btnBorder,
    '--theme-btn-hover-bg': sanitizeCssTokenValue(tokens.button.hoverBackgroundColor, '#1F2937'),
    '--theme-btn-hover-ink': sanitizeCssTokenValue(tokens.button.hoverTextColor, '#FFFFFF'),
    '--theme-btn-hover-border': sanitizeCssTokenValue(tokens.button.hoverBorderColor, btnBorder),
    '--theme-btn-hover-scale': resolveHoverScale(tokens.button.hoverScale),
    '--theme-btn-radius': sanitizeCssTokenValue(tokens.button.borderRadius, '8px'),
    '--theme-avatar-radius': sanitizeCssTokenValue(tokens.avatar.borderRadius, '9999px'),
    '--theme-avatar-border-width': sanitizeCssTokenValue(tokens.avatar.borderWidth, '2px'),
    '--theme-avatar-border': sanitizeCssTokenValue(tokens.avatar.borderColor, '#E5E7EB'),
    '--theme-anim-duration': `${durationMs}ms`,
    '--theme-bg-image': resolveBackgroundMediaVar(media),
    '--theme-bg-opacity': media ? String(Math.min(1, Math.max(0, media.opacity))) : '1',
    '--theme-bg-blur': media ? `${Math.min(40, Math.max(0, media.blur))}px` : '0px',
    ...resolveCustomCssVars(tokens.customCssVariables),
  };
}
