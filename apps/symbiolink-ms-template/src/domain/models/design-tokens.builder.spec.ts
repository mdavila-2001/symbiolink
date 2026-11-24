import {
  InvalidHexColorException,
  InvalidTemplateDataException,
} from '../exceptions/template-domain.exception.js';
import { DesignTokensBuilder } from './design-tokens.builder.js';

describe('DesignTokensBuilder', () => {
  it('builds a valid immutable DesignTokens object with normalized hex colors', () => {
    const tokens = DesignTokensBuilder.create()
      .withGlobal({
        fontFamily: 'Inter, sans-serif',
        backgroundColor: '#ffffff',
        textColor: '#111827',
        accentColor: '#2563eb',
      })
      .withCard({
        backgroundColor: '#F9FAFB',
        textColor: '#111827',
        borderWidth: '1px',
        borderColor: '#E5E7EB',
        borderRadius: '12px',
        shadow: '0 1px 3px 0 rgba(0, 0, 0, 0.1)',
      })
      .withButton({
        variant: 'SOLID',
        backgroundColor: '#111827',
        textColor: '#FFFFFF',
        borderColor: '#111827',
        borderWidth: '1px',
        borderRadius: '8px',
        hoverBackgroundColor: '#1F2937',
        hoverTextColor: '#FFFFFF',
        hoverBorderColor: '#1F2937',
        hoverScale: 1.02,
      })
      .withAvatar({
        borderRadius: '9999px',
        borderWidth: '2px',
        borderColor: '#E5E7EB',
      })
      .withAnimation({
        enabled: true,
        type: 'FADE',
        durationMs: 200,
      })
      .withCustomCssVariables({ '--brand-glow': '8px' })
      .build();

    expect(tokens.global.backgroundColor).toBe('#FFFFFF');
    expect(tokens.global.accentColor).toBe('#2563EB');
    expect(tokens.backgroundMedia).toBeUndefined();
    expect(tokens.customCssVariables).toEqual({ '--brand-glow': '8px' });
  });

  it('supports cloning and overriding partial sections from existing tokens', () => {
    const base = DesignTokensBuilder.createDefaultMinimal().build();
    const customized = DesignTokensBuilder.from(base)
      .withGlobal({
        ...base.global,
        accentColor: '#10B981',
      })
      .withBackgroundMedia({
        type: 'GRADIENT',
        url: 'https://assets.symbiolink.io/bg/emerald.webp',
        opacity: 0.85,
        blur: 4,
      })
      .build();

    expect(customized.global.accentColor).toBe('#10B981');
    expect(customized.card.backgroundColor).toBe(base.card.backgroundColor);
    expect(customized.backgroundMedia?.type).toBe('GRADIENT');
  });

  it('rejects invalid hex colors with InvalidHexColorException', () => {
    const builder = DesignTokensBuilder.createDefaultMinimal();

    expect(() =>
      builder.withGlobal({
        fontFamily: 'Inter, sans-serif',
        backgroundColor: 'rgb(255,0,0)',
        textColor: '#111827',
        accentColor: '#2563EB',
      }),
    ).toThrow(InvalidHexColorException);
  });

  it('rejects incomplete builders or invalid animation/media bounds with InvalidTemplateDataException', () => {
    expect(() => DesignTokensBuilder.create().build()).toThrow(
      InvalidTemplateDataException,
    );

    const builder = DesignTokensBuilder.createDefaultMinimal();
    expect(() =>
      builder.withAnimation({
        enabled: true,
        type: 'FADE',
        durationMs: -10,
      }),
    ).toThrow(InvalidTemplateDataException);

    expect(() =>
      builder.withBackgroundMedia({
        type: 'IMAGE',
        url: 'https://assets.symbiolink.io/bg.webp',
        opacity: 1.5,
        blur: 0,
      }),
    ).toThrow(InvalidTemplateDataException);
  });

  it('rejects null, wrong runtime types, and NaN values across token sections with InvalidTemplateDataException', () => {
    const builder = DesignTokensBuilder.createDefaultMinimal();

    expect(() =>
      builder.withCard({
        backgroundColor: '#F9FAFB',
        textColor: '#111827',
        borderWidth: null as unknown as string,
        borderColor: '#E5E7EB',
        borderRadius: '12px',
        shadow: 'none',
      }),
    ).toThrow(InvalidTemplateDataException);

    expect(() =>
      builder.withButton({
        variant: 'SOLID',
        backgroundColor: '#111827',
        textColor: '#FFFFFF',
        borderColor: '#111827',
        borderWidth: '1px',
        borderRadius: '8px',
        hoverBackgroundColor: '#1F2937',
        hoverTextColor: '#FFFFFF',
        hoverBorderColor: '#1F2937',
        hoverScale: Number.NaN,
      }),
    ).toThrow(InvalidTemplateDataException);

    expect(() =>
      builder.withAnimation({
        enabled: 'yes' as unknown as boolean,
        type: 'FADE',
        durationMs: '200' as unknown as number,
      }),
    ).toThrow(InvalidTemplateDataException);

    expect(() =>
      builder.withCustomCssVariables({
        '--bad-var': 123 as unknown as string,
      }),
    ).toThrow(InvalidTemplateDataException);
  });

  it('allows relative /api/v1/media/files WebP URLs and CSS gradients, while rejecting unsafe URLs', () => {
    const base = DesignTokensBuilder.createDefaultMinimal().build();
    const withMedia = DesignTokensBuilder.from(base)
      .withBackgroundMedia({
        type: 'IMAGE',
        url: '/api/v1/media/files/ab12cd34-bg.webp',
        opacity: 0.9,
        blur: 0,
      })
      .build();
    expect(withMedia.backgroundMedia?.url).toBe('/api/v1/media/files/ab12cd34-bg.webp');

    // ms-media serves uploads as /api/v1/media/files/<accountId>/<profileId>/<sha256>.webp
    const uploadedPath = '/api/v1/media/files/7a1f2c3d-0000-4000-8000-00000000abcd/94779f12-de8c-4010-9c36-aaea6d566132/' + 'a'.repeat(64) + '.webp';
    const withUploaded = DesignTokensBuilder.from(base)
      .withBackgroundMedia({ type: 'IMAGE', url: uploadedPath, opacity: 1, blur: 0 })
      .build();
    expect(withUploaded.backgroundMedia?.url).toBe(uploadedPath);
    expect(() =>
      DesignTokensBuilder.from(base).withBackgroundMedia({
        type: 'IMAGE',
        url: '/api/v1/media/files/../../admin',
        opacity: 1,
        blur: 0,
      }),
    ).toThrow(InvalidTemplateDataException);

    const withGradient = DesignTokensBuilder.from(base)
      .withBackgroundMedia({
        type: 'GRADIENT',
        url: 'linear-gradient(135deg, #042F2E 0%, #164E63 100%)',
        opacity: 1,
        blur: 0,
      })
      .build();
    expect(withGradient.backgroundMedia?.url).toContain('linear-gradient');

    expect(() =>
      DesignTokensBuilder.from(base).withBackgroundMedia({
        type: 'IMAGE',
        url: 'javascript:alert(1)',
        opacity: 1,
        blur: 0,
      }),
    ).toThrow(InvalidTemplateDataException);
  });
});
