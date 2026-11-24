import type { TemplateTokens } from './theme-template.model';

export interface CustomTemplateDto {
  readonly id: string;
  readonly accountId: string;
  readonly name: string;
  readonly baseTemplateId?: string | null;
  readonly tokens: TemplateTokens;
  readonly active: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface SaveCustomTemplateRequest {
  readonly name: string;
  readonly baseTemplateId?: string | null;
  readonly tokens: TemplateTokens;
}

export interface AssignCustomTemplateRequest {
  readonly customTemplateId: string | null;
}

function asTokenObject(raw: unknown): Readonly<Record<string, unknown>> | undefined {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw)
    ? (raw as Readonly<Record<string, unknown>>)
    : undefined;
}

/** Proyecta tokens personalizados sobre un tema base preservando la forma estricta `TemplateTokens`. */
export function mergeCustomTokensOverBase(
  base: TemplateTokens,
  override: Partial<TemplateTokens> | Readonly<Record<string, unknown>> | null | undefined,
): TemplateTokens {
  const root = asTokenObject(override);
  if (!root) {
    return base;
  }
  const global = asTokenObject(root['global']);
  const card = asTokenObject(root['card']);
  const button = asTokenObject(root['button']);
  const avatar = asTokenObject(root['avatar']);
  const animation = asTokenObject(root['animation']);
  const backgroundMedia = asTokenObject(root['backgroundMedia']);
  const customCssVariables = asTokenObject(root['customCssVariables']);
  return {
    global: global ? ({ ...base.global, ...global } as TemplateTokens['global']) : base.global,
    card: card ? ({ ...base.card, ...card } as TemplateTokens['card']) : base.card,
    button: button ? ({ ...base.button, ...button } as TemplateTokens['button']) : base.button,
    avatar: avatar ? ({ ...base.avatar, ...avatar } as TemplateTokens['avatar']) : base.avatar,
    animation: animation
      ? ({ ...base.animation, ...animation } as TemplateTokens['animation'])
      : base.animation,
    backgroundMedia:
      root['backgroundMedia'] === null
        ? undefined
        : backgroundMedia
          ? ({ ...(base.backgroundMedia ?? {}), ...backgroundMedia } as TemplateTokens['backgroundMedia'])
          : base.backgroundMedia,
    customCssVariables: customCssVariables
      ? ({ ...base.customCssVariables, ...customCssVariables } as Readonly<Record<string, string>>)
      : base.customCssVariables,
  };
}
