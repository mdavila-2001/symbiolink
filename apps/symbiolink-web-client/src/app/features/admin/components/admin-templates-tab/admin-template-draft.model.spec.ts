import { describe, expect, it } from 'vitest';
import {
  buildCreateCommandFromDraft,
  DEFAULT_TEMPLATE_DRAFT,
  parseTemplateJsonToDraft,
  tokensFromDraft,
  type TemplateEditorDraft,
} from './admin-template-draft.model';

const BASE: TemplateEditorDraft = { ...DEFAULT_TEMPLATE_DRAFT };

function parseOk(json: unknown): TemplateEditorDraft {
  const result = parseTemplateJsonToDraft(JSON.stringify(json), BASE);
  if (!result.ok) {
    throw new Error(`expected a valid import, got: ${result.error}`);
  }
  return result.draft;
}

function parseError(raw: string): string {
  const result = parseTemplateJsonToDraft(raw, BASE);
  if (result.ok) {
    throw new Error('expected the import to be rejected');
  }
  return result.error;
}

describe('parseTemplateJsonToDraft', () => {
  it('Given text that is not JSON, When importing, Then it reports invalid syntax', () => {
    expect(parseError('{ nope')).toContain('sintaxis');
  });

  it.each(['[]', '42', '"text"', 'null'])('Given %s as the root, When importing, Then it asks for an object', (raw) => {
    expect(parseError(raw)).toContain('objeto');
  });

  it('Given tokens without the global block, When importing, Then the global block is required', () => {
    expect(parseError(JSON.stringify({ tokens: { card: {} } }))).toContain('global');
  });

  it('Given an invalid hex color, When importing, Then the offending token is named', () => {
    const error = parseError(JSON.stringify({ tokens: { global: { backgroundColor: 'red' } } }));

    expect(error).toContain('backgroundColor');
  });

  it('Given an invalid color in a nested group, When importing, Then it is rejected too', () => {
    const error = parseError(JSON.stringify({ global: {}, button: { hoverTextColor: '#12' } }));

    expect(error).toContain('hoverTextColor');
  });

  it('Given a minimal global block, When importing, Then every other field keeps the base value', () => {
    const draft = parseOk({ global: {} });

    expect(draft).toEqual({ ...BASE, backgroundMediaEnabled: false });
  });

  it('Given a full template, When importing, Then identity, palette, button, animation and media are applied', () => {
    const draft = parseOk({
      id: 'aurora',
      name: 'Aurora',
      category: 'dark',
      isPremium: true,
      tokens: {
        global: { fontFamily: 'Poppins', backgroundColor: '#000000', textColor: '#FFFFFF', accentColor: '#22D3EE' },
        card: { backgroundColor: '#111111', borderRadius: '20px', shadow: 'none' },
        button: { variant: 'outline', hoverScale: 1.05 },
        avatar: { borderWidth: '4px' },
        animation: { enabled: true, type: 'FADE_UP', durationMs: 450 },
        backgroundMedia: { url: 'https://cdn.example.com/bg.webp' },
      },
    });

    expect(draft).toMatchObject({
      id: 'aurora',
      name: 'Aurora',
      category: 'DARK',
      isPremium: true,
      fontFamily: 'Poppins',
      backgroundColor: '#000000',
      textColor: '#FFFFFF',
      accentColor: '#22D3EE',
      cardBackgroundColor: '#111111',
      cardBorderRadius: '20px',
      buttonVariant: 'OUTLINE',
      buttonHoverScale: '1.05',
      avatarBorderWidth: '4px',
      animationEnabled: true,
      animationDurationMs: '450',
      backgroundMediaEnabled: true,
      backgroundMediaUrl: 'https://cdn.example.com/bg.webp',
    });
  });

  it('Given an unknown category and button variant, When importing, Then the base values are kept', () => {
    const draft = parseOk({ category: 'weird', global: {}, button: { variant: 'sparkly' } });

    expect(draft.category).toBe(BASE.category);
    expect(draft.buttonVariant).toBe(BASE.buttonVariant);
  });
});

describe('tokensFromDraft / buildCreateCommandFromDraft', () => {
  it('Given blank text fields, When building tokens, Then safe defaults are used', () => {
    const tokens = tokensFromDraft({ ...BASE, fontFamily: '  ', cardBorderRadius: '', cardShadow: ' ' });

    expect(tokens.global.fontFamily).toBe('Inter, sans-serif');
    expect(tokens.card.borderRadius).toBe('12px');
    expect(tokens.card.shadow).toBe('none');
  });

  it('Given out-of-range numbers, When building tokens, Then they are clamped', () => {
    const tokens = tokensFromDraft({ ...BASE, buttonHoverScale: '9', animationDurationMs: '99999' });

    expect(tokens.button.hoverScale).toBe(1.1);
    expect(tokens.animation.durationMs).toBe(3000);
  });

  it('Given a draft, When building the create command, Then the id is normalised and the background is explicit', () => {
    const command = buildCreateCommandFromDraft({ ...BASE, id: '  Aurora-Dark ', name: ' Aurora ', studioAlias: '' });

    expect(command.id).toBe('aurora-dark');
    expect(command.name).toBe('Aurora');
    expect(command.studioAlias).toBe('Aurora');
    expect(command.tokens?.backgroundMedia).toBeNull();
  });
});
