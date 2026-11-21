import type {
  CreateTemplateCommand,
  TemplateViewDto,
  UpdateTemplateCommand,
} from '../../../../core/models/template-api.model';
import type {
  AnimationType,
  BackgroundMediaTokens,
  ButtonVariant,
  TemplateCategory,
  TemplateTokens,
} from '../../../../core/models/theme-template.model';

export type TemplateMediaTarget = 'preview' | 'background';
export type TemplateStudioSection = 'IDENTITY' | 'PALETTE' | 'INTERACTION' | 'JSON';

export interface TemplateMediaUploadEvent {
  readonly target: TemplateMediaTarget;
  readonly file: File;
}

export interface TemplateMediaUploadedPayload {
  readonly target: TemplateMediaTarget;
  readonly url: string;
  readonly seq: number;
}

export interface TemplateEditorDraft {
  readonly id: string;
  readonly name: string;
  readonly studioAlias: string;
  readonly description: string;
  readonly category: TemplateCategory;
  readonly isPremium: boolean;
  readonly previewImageUrl: string;
  readonly fontFamily: string;
  readonly backgroundColor: string;
  readonly textColor: string;
  readonly accentColor: string;
  readonly cardBackgroundColor: string;
  readonly cardTextColor: string;
  readonly cardBorderWidth: string;
  readonly cardBorderColor: string;
  readonly cardBorderRadius: string;
  readonly cardShadow: string;
  readonly buttonVariant: ButtonVariant;
  readonly buttonBackgroundColor: string;
  readonly buttonTextColor: string;
  readonly buttonBorderColor: string;
  readonly buttonBorderWidth: string;
  readonly buttonBorderRadius: string;
  readonly buttonHoverBackgroundColor: string;
  readonly buttonHoverTextColor: string;
  readonly buttonHoverBorderColor: string;
  readonly buttonHoverScale: string;
  readonly avatarBorderRadius: string;
  readonly avatarBorderWidth: string;
  readonly avatarBorderColor: string;
  readonly animationEnabled: boolean;
  readonly animationType: AnimationType;
  readonly animationDurationMs: string;
  readonly backgroundMediaEnabled: boolean;
  readonly backgroundMediaType: 'IMAGE' | 'GRADIENT' | 'VIDEO';
  readonly backgroundMediaUrl: string;
  readonly backgroundMediaOpacity: string;
  readonly backgroundMediaBlur: string;
  readonly customCssVariables: Readonly<Record<string, string>>;
}

export const STUDIO_FONT_OPTIONS: readonly string[] = [
  'Inter, sans-serif',
  'Plus Jakarta Sans, sans-serif',
  'Merriweather, serif',
  'Space Grotesk, sans-serif',
  'JetBrains Mono, monospace',
];

export const BUTTON_VARIANTS: readonly ButtonVariant[] = ['SOLID', 'OUTLINE', 'SOFT', 'GHOST'];
export const ANIMATION_TYPES: readonly AnimationType[] = ['NONE', 'FADE', 'PULSE', 'BOUNCE', 'SHIMMER'];
const HEX_COLOR_REGEX = /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{8})$/;
const PREVIEW_URL_REGEX = /^(https?:\/\/.*|\/api\/v1\/media\/files\/.*|\/assets\/.*)$/i;

export const DEFAULT_TEMPLATE_DRAFT: TemplateEditorDraft = {
  id: '',
  name: '',
  studioAlias: '',
  description: '',
  category: 'MINIMAL',
  isPremium: false,
  previewImageUrl: 'https://assets.symbiolink.io/templates/minimal-preview.webp',
  fontFamily: 'Inter, sans-serif',
  backgroundColor: '#FFFFFF',
  textColor: '#111827',
  accentColor: '#2563EB',
  cardBackgroundColor: '#F8FAFC',
  cardTextColor: '#0F172A',
  cardBorderWidth: '1px',
  cardBorderColor: '#E2E8F0',
  cardBorderRadius: '12px',
  cardShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
  buttonVariant: 'SOLID',
  buttonBackgroundColor: '#111827',
  buttonTextColor: '#FFFFFF',
  buttonBorderColor: '#111827',
  buttonBorderWidth: '1px',
  buttonBorderRadius: '8px',
  buttonHoverBackgroundColor: '#1E293B',
  buttonHoverTextColor: '#FFFFFF',
  buttonHoverBorderColor: '#1E293B',
  buttonHoverScale: '1.02',
  avatarBorderRadius: '9999px',
  avatarBorderWidth: '2px',
  avatarBorderColor: '#CBD5E1',
  animationEnabled: true,
  animationType: 'FADE',
  animationDurationMs: '200',
  backgroundMediaEnabled: false,
  backgroundMediaType: 'GRADIENT',
  backgroundMediaUrl: 'radial-gradient(circle at top right, #DBEAFE 0%, #FFFFFF 65%)',
  backgroundMediaOpacity: '1',
  backgroundMediaBlur: '0',
  customCssVariables: {},
};

export function draftFromTemplate(template: TemplateViewDto): TemplateEditorDraft {
  const { tokens } = template;
  const media = tokens.backgroundMedia ?? null;
  return {
    id: template.id,
    name: template.name,
    studioAlias: template.studioAlias,
    description: template.description,
    category: template.category,
    isPremium: template.isPremium,
    previewImageUrl: template.previewImageUrl || DEFAULT_TEMPLATE_DRAFT.previewImageUrl,
    fontFamily: tokens.global.fontFamily,
    backgroundColor: tokens.global.backgroundColor,
    textColor: tokens.global.textColor,
    accentColor: tokens.global.accentColor,
    cardBackgroundColor: tokens.card.backgroundColor,
    cardTextColor: tokens.card.textColor,
    cardBorderWidth: tokens.card.borderWidth,
    cardBorderColor: tokens.card.borderColor,
    cardBorderRadius: tokens.card.borderRadius,
    cardShadow: tokens.card.shadow,
    buttonVariant: tokens.button.variant,
    buttonBackgroundColor: tokens.button.backgroundColor,
    buttonTextColor: tokens.button.textColor,
    buttonBorderColor: tokens.button.borderColor,
    buttonBorderWidth: tokens.button.borderWidth,
    buttonBorderRadius: tokens.button.borderRadius,
    buttonHoverBackgroundColor: tokens.button.hoverBackgroundColor,
    buttonHoverTextColor: tokens.button.hoverTextColor,
    buttonHoverBorderColor: tokens.button.hoverBorderColor,
    buttonHoverScale: String(tokens.button.hoverScale),
    avatarBorderRadius: tokens.avatar.borderRadius,
    avatarBorderWidth: tokens.avatar.borderWidth,
    avatarBorderColor: tokens.avatar.borderColor,
    animationEnabled: tokens.animation.enabled,
    animationType: tokens.animation.type,
    animationDurationMs: String(tokens.animation.durationMs),
    backgroundMediaEnabled: media !== null,
    backgroundMediaType: media?.type ?? 'GRADIENT',
    backgroundMediaUrl: media?.url ?? DEFAULT_TEMPLATE_DRAFT.backgroundMediaUrl,
    backgroundMediaOpacity: String(media?.opacity ?? 1),
    backgroundMediaBlur: String(media?.blur ?? 0),
    customCssVariables: tokens.customCssVariables ?? {},
  };
}

function clampFinite(raw: string, fallback: number, min: number, max: number): number {
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, parsed));
}

function buildBackgroundMedia(d: TemplateEditorDraft): BackgroundMediaTokens | null {
  if (!d.backgroundMediaEnabled || d.backgroundMediaUrl.trim().length === 0) {
    return null;
  }
  return {
    type: d.backgroundMediaType,
    url: d.backgroundMediaUrl.trim(),
    opacity: clampFinite(d.backgroundMediaOpacity, 1, 0, 1),
    blur: Math.round(clampFinite(d.backgroundMediaBlur, 0, 0, 40)),
  };
}

export function tokensFromDraft(d: TemplateEditorDraft): TemplateTokens {
  const media = buildBackgroundMedia(d);
  return {
    global: {
      fontFamily: d.fontFamily.trim() || 'Inter, sans-serif',
      backgroundColor: d.backgroundColor,
      textColor: d.textColor,
      accentColor: d.accentColor,
    },
    card: {
      backgroundColor: d.cardBackgroundColor,
      textColor: d.cardTextColor,
      borderWidth: d.cardBorderWidth.trim() || '1px',
      borderColor: d.cardBorderColor,
      borderRadius: d.cardBorderRadius.trim() || '12px',
      shadow: d.cardShadow.trim() || 'none',
    },
    button: {
      variant: d.buttonVariant,
      backgroundColor: d.buttonBackgroundColor,
      textColor: d.buttonTextColor,
      borderColor: d.buttonBorderColor,
      borderWidth: d.buttonBorderWidth.trim() || '1px',
      borderRadius: d.buttonBorderRadius.trim() || '8px',
      hoverBackgroundColor: d.buttonHoverBackgroundColor,
      hoverTextColor: d.buttonHoverTextColor,
      hoverBorderColor: d.buttonHoverBorderColor,
      hoverScale: clampFinite(d.buttonHoverScale, 1.02, 0.95, 1.1),
    },
    avatar: {
      borderRadius: d.avatarBorderRadius.trim() || '9999px',
      borderWidth: d.avatarBorderWidth.trim() || '2px',
      borderColor: d.avatarBorderColor,
    },
    animation: {
      enabled: d.animationEnabled,
      type: d.animationType,
      durationMs: Math.round(clampFinite(d.animationDurationMs, 200, 0, 3000)),
    },
    backgroundMedia: media ?? undefined,
    customCssVariables: d.customCssVariables,
  };
}

export function buildCreateCommandFromDraft(d: TemplateEditorDraft): CreateTemplateCommand {
  const tokens = tokensFromDraft(d);
  const name = d.name.trim();
  const preview = PREVIEW_URL_REGEX.test(d.previewImageUrl.trim())
    ? d.previewImageUrl.trim()
    : DEFAULT_TEMPLATE_DRAFT.previewImageUrl;
  return {
    id: d.id.trim().toLowerCase(),
    studioAlias: d.studioAlias.trim() || name,
    name,
    description: d.description.trim(),
    category: d.category,
    isPremium: d.isPremium,
    previewImageUrl: preview,
    tokens: { ...tokens, backgroundMedia: tokens.backgroundMedia ?? null },
  };
}

export function buildUpdateCommandFromDraft(
  template: TemplateViewDto,
  d: TemplateEditorDraft,
): UpdateTemplateCommand {
  const tokens = tokensFromDraft(d);
  const preview = d.previewImageUrl.trim();
  return {
    studioAlias: d.studioAlias.trim() || template.studioAlias,
    name: d.name.trim(),
    description: d.description.trim(),
    category: d.category,
    isPremium: d.isPremium,
    ...(PREVIEW_URL_REGEX.test(preview) ? { previewImageUrl: preview } : {}),
    tokens: { ...tokens, backgroundMedia: tokens.backgroundMedia ?? null },
  };
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val !== null && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function readHex(obj: Record<string, unknown> | null, key: string, fallback: string): string | null {
  const raw = obj?.[key];
  if (raw === undefined) {
    return fallback;
  }
  return typeof raw === 'string' && HEX_COLOR_REGEX.test(raw.trim()) ? raw.trim() : null;
}

export type JsonImportResult =
  | { readonly ok: true; readonly draft: TemplateEditorDraft }
  | { readonly ok: false; readonly error: string };

function validateParsedColors(
  g: Record<string, unknown>,
  c: Record<string, unknown> | null,
  b: Record<string, unknown> | null,
  a: Record<string, unknown> | null,
  base: TemplateEditorDraft,
): string | null {
  const pairs: readonly [Record<string, unknown> | null, string, string][] = [
    [g, 'backgroundColor', base.backgroundColor],
    [g, 'textColor', base.textColor],
    [g, 'accentColor', base.accentColor],
    [c, 'backgroundColor', base.cardBackgroundColor],
    [c, 'textColor', base.cardTextColor],
    [c, 'borderColor', base.cardBorderColor],
    [b, 'backgroundColor', base.buttonBackgroundColor],
    [b, 'textColor', base.buttonTextColor],
    [b, 'borderColor', base.buttonBorderColor],
    [b, 'hoverBackgroundColor', base.buttonHoverBackgroundColor],
    [b, 'hoverTextColor', base.buttonHoverTextColor],
    [b, 'hoverBorderColor', base.buttonHoverBorderColor],
    [a, 'borderColor', base.avatarBorderColor],
  ];
  for (const [obj, key, fallback] of pairs) {
    if (readHex(obj, key, fallback) === null) {
      return `El token "${key}" debe ser un hex #RRGGBB válido.`;
    }
  }
  return null;
}

/** Valida e importa un JSON completo de plantilla o un bloque `tokens` al borrador activo. */
export function parseTemplateJsonToDraft(
  rawJson: string,
  base: TemplateEditorDraft,
): JsonImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'El JSON no tiene sintaxis válida.' };
  }
  const root = asRecord(parsed);
  if (!root) {
    return { ok: false, error: 'La raíz del JSON debe ser un objeto.' };
  }
  const tokensObj = asRecord(root['tokens']) ?? root;
  const global = asRecord(tokensObj['global']);
  if (!global) {
    return { ok: false, error: 'Falta el bloque obligatorio "global" en tokens.' };
  }
  const card = asRecord(tokensObj['card']);
  const button = asRecord(tokensObj['button']);
  const avatar = asRecord(tokensObj['avatar']);
  const colorError = validateParsedColors(global, card, button, avatar, base);
  if (colorError !== null) {
    return { ok: false, error: colorError };
  }
  const mergedDraft = applyImportedFields(root, tokensObj, global, card, button, avatar, base);
  return { ok: true, draft: mergedDraft };
}

function readStr(obj: Record<string, unknown> | null, key: string, fallback: string): string {
  const val = obj?.[key];
  return typeof val === 'string' && val.trim().length > 0 ? val.trim() : fallback;
}

function applyImportedFields(
  root: Record<string, unknown>,
  tokensObj: Record<string, unknown>,
  g: Record<string, unknown>,
  c: Record<string, unknown> | null,
  b: Record<string, unknown> | null,
  a: Record<string, unknown> | null,
  base: TemplateEditorDraft,
): TemplateEditorDraft {
  const anim = asRecord(tokensObj['animation']);
  const media = asRecord(tokensObj['backgroundMedia']);
  const rawCat = typeof root['category'] === 'string' ? root['category'].trim().toUpperCase() : '';
  const category =
    rawCat === 'MINIMAL' || rawCat === 'DARK' || rawCat === 'CREATOR' || rawCat === 'PROFESSIONAL'
      ? (rawCat as TemplateCategory)
      : base.category;
  const rawVar = typeof b?.['variant'] === 'string' ? b['variant'].trim().toUpperCase() : '';
  const buttonVariant = BUTTON_VARIANTS.includes(rawVar as ButtonVariant)
    ? (rawVar as ButtonVariant)
    : base.buttonVariant;
  return {
    ...base,
    id: readStr(root, 'id', base.id),
    name: readStr(root, 'name', base.name),
    studioAlias: readStr(root, 'studioAlias', base.studioAlias),
    description: readStr(root, 'description', base.description),
    category,
    isPremium: typeof root['isPremium'] === 'boolean' ? root['isPremium'] : base.isPremium,
    previewImageUrl: readStr(root, 'previewImageUrl', base.previewImageUrl),
    fontFamily: readStr(g, 'fontFamily', base.fontFamily),
    backgroundColor: readHex(g, 'backgroundColor', base.backgroundColor) ?? base.backgroundColor,
    textColor: readHex(g, 'textColor', base.textColor) ?? base.textColor,
    accentColor: readHex(g, 'accentColor', base.accentColor) ?? base.accentColor,
    cardBackgroundColor: readHex(c, 'backgroundColor', base.cardBackgroundColor) ?? base.cardBackgroundColor,
    cardTextColor: readHex(c, 'textColor', base.cardTextColor) ?? base.cardTextColor,
    cardBorderWidth: readStr(c, 'borderWidth', base.cardBorderWidth),
    cardBorderColor: readHex(c, 'borderColor', base.cardBorderColor) ?? base.cardBorderColor,
    cardBorderRadius: readStr(c, 'borderRadius', base.cardBorderRadius),
    cardShadow: readStr(c, 'shadow', base.cardShadow),
    buttonVariant,
    buttonBackgroundColor: readHex(b, 'backgroundColor', base.buttonBackgroundColor) ?? base.buttonBackgroundColor,
    buttonTextColor: readHex(b, 'textColor', base.buttonTextColor) ?? base.buttonTextColor,
    buttonBorderColor: readHex(b, 'borderColor', base.buttonBorderColor) ?? base.buttonBorderColor,
    buttonBorderWidth: readStr(b, 'borderWidth', base.buttonBorderWidth),
    buttonBorderRadius: readStr(b, 'borderRadius', base.buttonBorderRadius),
    buttonHoverBackgroundColor: readHex(b, 'hoverBackgroundColor', base.buttonHoverBackgroundColor) ?? base.buttonHoverBackgroundColor,
    buttonHoverTextColor: readHex(b, 'hoverTextColor', base.buttonHoverTextColor) ?? base.buttonHoverTextColor,
    buttonHoverBorderColor: readHex(b, 'hoverBorderColor', base.buttonHoverBorderColor) ?? base.buttonHoverBorderColor,
    buttonHoverScale: typeof b?.['hoverScale'] === 'number' ? String(b['hoverScale']) : base.buttonHoverScale,
    avatarBorderRadius: readStr(a, 'borderRadius', base.avatarBorderRadius),
    avatarBorderWidth: readStr(a, 'borderWidth', base.avatarBorderWidth),
    avatarBorderColor: readHex(a, 'borderColor', base.avatarBorderColor) ?? base.avatarBorderColor,
    animationEnabled: typeof anim?.['enabled'] === 'boolean' ? anim['enabled'] : base.animationEnabled,
    animationType: ANIMATION_TYPES.includes(anim?.['type'] as AnimationType)
      ? (anim?.['type'] as AnimationType)
      : base.animationType,
    animationDurationMs:
      typeof anim?.['durationMs'] === 'number' ? String(anim['durationMs']) : base.animationDurationMs,
    backgroundMediaEnabled: media !== null,
    backgroundMediaUrl: readStr(media, 'url', base.backgroundMediaUrl),
  };
}
