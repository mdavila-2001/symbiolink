import { InvalidTemplateDataException } from '../exceptions/template-domain.exception.js';
import {
  ANIMATION_TYPES,
  BACKGROUND_MEDIA_TYPES,
  BUTTON_VARIANTS,
  type AnimationTokens,
  type AvatarTokens,
  type BackgroundMediaTokens,
  type ButtonTokens,
  type CardTokens,
  type DesignTokens,
  type GlobalTokens,
} from './design-tokens.model.js';
import { HexColor } from './hex-color.model.js';

const DEFAULT_WHITE = '#FFFFFF';
const DEFAULT_TEXT = '#111827';
const DEFAULT_BORDER = '#E5E7EB';
const DEFAULT_THIN_WIDTH = '1px';
const DEFAULT_PILL_RADIUS = '9999px';
const SAFE_MEDIA_URL_PATTERN = /^(https?:\/\/.+|\/api\/v1\/media\/files\/(?!.*\.\.)[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*)$/;
const SAFE_CSS_GRADIENT_PATTERN = /^(linear|radial|conic)-gradient\([^;{}<>]+\)$/i;
const UNSAFE_CSS_VALUE_PATTERN = /[;{}<>]|javascript:|expression\(/i;

export class DesignTokensBuilder {
  private globalTokens?: GlobalTokens;
  private cardTokens?: CardTokens;
  private buttonTokens?: ButtonTokens;
  private avatarTokens?: AvatarTokens;
  private animationTokens?: AnimationTokens;
  private backgroundMediaTokens?: BackgroundMediaTokens;
  private customVariables: Readonly<Record<string, string>> = {};

  private constructor() {}

  public static create(): DesignTokensBuilder {
    return new DesignTokensBuilder();
  }

  public static from(tokens: DesignTokens): DesignTokensBuilder {
    if (!tokens || typeof tokens !== 'object') {
      throw new InvalidTemplateDataException('tokens must be a valid object.');
    }
    const builder = new DesignTokensBuilder()
      .withGlobal(tokens.global)
      .withCard(tokens.card)
      .withButton(tokens.button)
      .withAvatar(tokens.avatar)
      .withAnimation(tokens.animation)
      .withCustomCssVariables(tokens.customCssVariables ?? {});

    if (
      tokens.backgroundMedia !== undefined &&
      tokens.backgroundMedia !== null
    ) {
      builder.withBackgroundMedia(tokens.backgroundMedia);
    }
    return builder;
  }

  public static createDefaultMinimal(): DesignTokensBuilder {
    return new DesignTokensBuilder()
      .withGlobal({
        fontFamily: 'Inter, sans-serif',
        backgroundColor: DEFAULT_WHITE,
        textColor: DEFAULT_TEXT,
        accentColor: '#2563EB',
      })
      .withCard({
        backgroundColor: '#F9FAFB',
        textColor: DEFAULT_TEXT,
        borderWidth: DEFAULT_THIN_WIDTH,
        borderColor: DEFAULT_BORDER,
        borderRadius: '12px',
        shadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
      })
      .withButton({
        variant: 'SOLID',
        backgroundColor: DEFAULT_TEXT,
        textColor: DEFAULT_WHITE,
        borderColor: DEFAULT_TEXT,
        borderWidth: DEFAULT_THIN_WIDTH,
        borderRadius: '8px',
        hoverBackgroundColor: '#1F2937',
        hoverTextColor: DEFAULT_WHITE,
        hoverBorderColor: '#1F2937',
        hoverScale: 1.02,
      })
      .withAvatar({
        borderRadius: DEFAULT_PILL_RADIUS,
        borderWidth: '2px',
        borderColor: DEFAULT_BORDER,
      })
      .withAnimation({ enabled: true, type: 'FADE', durationMs: 200 });
  }

  public withGlobal(global: GlobalTokens): this {
    this.assertObject(global, 'tokens.global');
    this.globalTokens = Object.freeze({
      fontFamily: this.readRequiredString(
        global.fontFamily,
        'tokens.global.fontFamily',
      ),
      backgroundColor: this.readHexColor(
        global.backgroundColor,
        'tokens.global.backgroundColor',
      ),
      textColor: this.readHexColor(
        global.textColor,
        'tokens.global.textColor',
      ),
      accentColor: this.readHexColor(
        global.accentColor,
        'tokens.global.accentColor',
      ),
    });
    return this;
  }

  public withCard(card: CardTokens): this {
    this.assertObject(card, 'tokens.card');
    this.cardTokens = Object.freeze({
      backgroundColor: this.readHexColor(
        card.backgroundColor,
        'tokens.card.backgroundColor',
      ),
      textColor: this.readHexColor(card.textColor, 'tokens.card.textColor'),
      borderWidth: this.readRequiredString(
        card.borderWidth,
        'tokens.card.borderWidth',
      ),
      borderColor: this.readHexColor(
        card.borderColor,
        'tokens.card.borderColor',
      ),
      borderRadius: this.readRequiredString(
        card.borderRadius,
        'tokens.card.borderRadius',
      ),
      shadow: this.readRequiredString(card.shadow, 'tokens.card.shadow'),
    });
    return this;
  }

  public withButton(button: ButtonTokens): this {
    this.assertObject(button, 'tokens.button');
    if (!BUTTON_VARIANTS.includes(button.variant)) {
      throw new InvalidTemplateDataException('Invalid button variant.');
    }
    this.assertFiniteNumber(
      button.hoverScale,
      'tokens.button.hoverScale',
      0,
      10,
    );
    this.buttonTokens = Object.freeze({
      variant: button.variant,
      backgroundColor: this.readHexColor(
        button.backgroundColor,
        'tokens.button.backgroundColor',
      ),
      textColor: this.readHexColor(button.textColor, 'tokens.button.textColor'),
      borderColor: this.readHexColor(
        button.borderColor,
        'tokens.button.borderColor',
      ),
      borderWidth: this.readRequiredString(
        button.borderWidth,
        'tokens.button.borderWidth',
      ),
      borderRadius: this.readRequiredString(
        button.borderRadius,
        'tokens.button.borderRadius',
      ),
      hoverBackgroundColor: this.readHexColor(
        button.hoverBackgroundColor,
        'tokens.button.hoverBackgroundColor',
      ),
      hoverTextColor: this.readHexColor(
        button.hoverTextColor,
        'tokens.button.hoverTextColor',
      ),
      hoverBorderColor: this.readHexColor(
        button.hoverBorderColor,
        'tokens.button.hoverBorderColor',
      ),
      hoverScale: button.hoverScale,
    });
    return this;
  }

  public withAvatar(avatar: AvatarTokens): this {
    this.assertObject(avatar, 'tokens.avatar');
    this.avatarTokens = Object.freeze({
      borderRadius: this.readRequiredString(
        avatar.borderRadius,
        'tokens.avatar.borderRadius',
      ),
      borderWidth: this.readRequiredString(
        avatar.borderWidth,
        'tokens.avatar.borderWidth',
      ),
      borderColor: this.readHexColor(
        avatar.borderColor,
        'tokens.avatar.borderColor',
      ),
    });
    return this;
  }

  public withAnimation(animation: AnimationTokens): this {
    this.assertObject(animation, 'tokens.animation');
    if (
      typeof animation.enabled !== 'boolean' ||
      !ANIMATION_TYPES.includes(animation.type)
    ) {
      throw new InvalidTemplateDataException('Invalid animation tokens.');
    }
    this.assertFiniteNumber(
      animation.durationMs,
      'tokens.animation.durationMs',
      0,
      60000,
    );
    this.animationTokens = Object.freeze({
      enabled: animation.enabled,
      type: animation.type,
      durationMs: animation.durationMs,
    });
    return this;
  }

  public withBackgroundMedia(media?: BackgroundMediaTokens): this {
    if (media === undefined || media === null) {
      this.backgroundMediaTokens = undefined;
      return this;
    }
    const sanitizedUrl = this.validateBackgroundMedia(media);
    this.backgroundMediaTokens = Object.freeze({
      type: media.type,
      url: sanitizedUrl,
      opacity: media.opacity,
      blur: media.blur,
    });
    return this;
  }

  public withCustomCssVariables(vars: Readonly<Record<string, string>>): this {
    this.assertObject(vars, 'tokens.customCssVariables');
    const sanitized: Record<string, string> = {};
    for (const [key, val] of Object.entries(vars)) {
      if (typeof val !== 'string') {
        throw new InvalidTemplateDataException(
          `Custom CSS variable '${key}' must be a string.`,
        );
      }
      sanitized[key] = val;
    }
    this.customVariables = Object.freeze(sanitized);
    return this;
  }

  public build(): DesignTokens {
    if (
      !this.globalTokens ||
      !this.cardTokens ||
      !this.buttonTokens ||
      !this.avatarTokens ||
      !this.animationTokens
    ) {
      throw new InvalidTemplateDataException(
        'DesignTokens requires global, card, button, avatar, and animation sections.',
      );
    }
    return Object.freeze({
      global: this.globalTokens,
      card: this.cardTokens,
      button: this.buttonTokens,
      avatar: this.avatarTokens,
      animation: this.animationTokens,
      backgroundMedia: this.backgroundMediaTokens,
      customCssVariables: this.customVariables,
    });
  }

  private validateBackgroundMedia(media: BackgroundMediaTokens): string {
    this.assertObject(media, 'tokens.backgroundMedia');
    if (!BACKGROUND_MEDIA_TYPES.includes(media.type)) {
      throw new InvalidTemplateDataException(
        'Invalid backgroundMedia.type value.',
      );
    }
    const url = this.validateMediaUrl(media);
    this.assertFiniteNumber(
      media.opacity,
      'tokens.backgroundMedia.opacity',
      0,
      1,
    );
    this.assertFiniteNumber(
      media.blur,
      'tokens.backgroundMedia.blur',
      0,
      1000,
    );
    return url;
  }

  private validateMediaUrl(media: BackgroundMediaTokens): string {
    const url = this.readRequiredString(media.url, 'tokens.backgroundMedia.url');
    if (UNSAFE_CSS_VALUE_PATTERN.test(url)) {
      throw new InvalidTemplateDataException(
        'tokens.backgroundMedia.url contains unsafe characters.',
      );
    }
    const isMediaUrl = SAFE_MEDIA_URL_PATTERN.test(url);
    const valid =
      media.type === 'GRADIENT'
        ? isMediaUrl || SAFE_CSS_GRADIENT_PATTERN.test(url)
        : isMediaUrl;
    if (!valid) {
      throw new InvalidTemplateDataException(
        'Invalid tokens.backgroundMedia.url format for selected type.',
      );
    }
    return url;
  }

  private assertObject(value: unknown, fieldName: string): void {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new InvalidTemplateDataException(`${fieldName} must be an object.`);
    }
  }

  private readRequiredString(value: unknown, fieldName: string): string {
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new InvalidTemplateDataException(
        `${fieldName} must be a non-empty string.`,
      );
    }
    return value.trim();
  }

  private readHexColor(value: unknown, fieldName: string): string {
    if (typeof value !== 'string') {
      throw new InvalidTemplateDataException(
        `${fieldName} must be a hex color string.`,
      );
    }
    return HexColor.normalize(value);
  }

  private assertFiniteNumber(
    value: unknown,
    fieldName: string,
    min: number,
    max: number,
  ): void {
    if (
      typeof value !== 'number' ||
      !Number.isFinite(value) ||
      value < min ||
      value > max
    ) {
      throw new InvalidTemplateDataException(
        `${fieldName} must be a finite number between ${min} and ${max}.`,
      );
    }
  }
}
