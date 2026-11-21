import { describe, expect, it } from 'vitest';
import { mergeCustomTokensOverBase } from './custom-template-api.model';
import type { TemplateTokens } from './theme-template.model';

const BASE: TemplateTokens = {
  global: { fontFamily: 'Inter', backgroundColor: '#FFFFFF', textColor: '#111111', accentColor: '#2563EB' },
  card: { backgroundColor: '#F8FAFC', textColor: '#0F172A', borderColor: '#E2E8F0', borderRadius: '12px', shadow: 'none' },
  button: { variant: 'SOLID', backgroundColor: '#2563EB', textColor: '#FFFFFF', borderColor: '#2563EB', borderRadius: '8px' },
  avatar: { shape: 'CIRCLE', borderColor: '#FFFFFF', borderWidth: '2px' },
  animation: { preset: 'NONE' },
  backgroundMedia: { type: 'GRADIENT', url: 'linear-gradient(#fff,#eee)', opacity: 1, blur: 0 },
  customCssVariables: { '--sl-keep': '1' },
} as unknown as TemplateTokens;

describe('mergeCustomTokensOverBase', () => {
  it.each([undefined, null, [] as unknown as Record<string, unknown>, 'text' as unknown as Record<string, unknown>])(
    'Given %s as override, When merging, Then the base theme is returned untouched',
    (override) => {
      expect(mergeCustomTokensOverBase(BASE, override)).toBe(BASE);
    },
  );

  it('Given a partial override with only global colors, When merging, Then the other groups keep the base values', () => {
    const merged = mergeCustomTokensOverBase(BASE, { global: { backgroundColor: '#000000' } });

    expect(merged.global).toEqual({ ...BASE.global, backgroundColor: '#000000' });
    expect(merged.card).toBe(BASE.card);
    expect(merged.button).toBe(BASE.button);
    expect(merged.avatar).toBe(BASE.avatar);
    expect(merged.animation).toBe(BASE.animation);
    expect(merged.customCssVariables).toBe(BASE.customCssVariables);
  });

  it('Given overrides for every group, When merging, Then each group is merged over the base without losing base keys', () => {
    const merged = mergeCustomTokensOverBase(BASE, {
      card: { borderRadius: '24px' },
      button: { variant: 'OUTLINE' },
      avatar: { shape: 'SQUARE' },
      animation: { preset: 'FADE_UP' },
      customCssVariables: { '--sl-extra': '2' },
    });

    expect(merged.card).toEqual({ ...BASE.card, borderRadius: '24px' });
    expect(merged.button).toEqual({ ...BASE.button, variant: 'OUTLINE' });
    expect(merged.avatar).toEqual({ ...BASE.avatar, shape: 'SQUARE' });
    expect(merged.animation).toEqual({ ...BASE.animation, preset: 'FADE_UP' });
    expect(merged.customCssVariables).toEqual({ '--sl-keep': '1', '--sl-extra': '2' });
  });

  it('Given backgroundMedia null, When merging, Then the base background is removed', () => {
    const merged = mergeCustomTokensOverBase(BASE, { backgroundMedia: null } as unknown as Record<string, unknown>);

    expect(merged.backgroundMedia).toBeUndefined();
  });

  it('Given a partial backgroundMedia, When merging, Then it is merged over the base background', () => {
    const merged = mergeCustomTokensOverBase(BASE, { backgroundMedia: { opacity: 0.5 } });

    expect(merged.backgroundMedia).toEqual({ ...BASE.backgroundMedia, opacity: 0.5 });
  });

  it('Given a base without background, When the override brings one, Then it is used as is', () => {
    const noBackground = { ...BASE, backgroundMedia: undefined } as TemplateTokens;

    const merged = mergeCustomTokensOverBase(noBackground, { backgroundMedia: { type: 'IMAGE', url: 'https://cdn.test/a.webp' } });

    expect(merged.backgroundMedia).toEqual({ type: 'IMAGE', url: 'https://cdn.test/a.webp' });
  });

  it('Given unrelated keys only, When merging, Then the result equals the base values', () => {
    expect(mergeCustomTokensOverBase(BASE, { foo: 1 })).toEqual(BASE);
  });
});
