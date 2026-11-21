import { describe, expect, it } from 'vitest';
import { parseBlockConfig, toPublicBlockNode, type ContentBlockDto } from './blocks-api.model';

function block(type: string, configuration: unknown, overrides: Partial<ContentBlockDto> = {}): ContentBlockDto {
  return {
    id: 'blk-1',
    profileId: 'prf-1',
    parentBlockId: null,
    type,
    sortOrder: 3,
    active: true,
    configuration: typeof configuration === 'string' ? configuration : JSON.stringify(configuration),
    ...overrides,
  };
}

describe('parseBlockConfig', () => {
  it('Given a JSON object, When parsed, Then it is returned as is', () => {
    expect(parseBlockConfig('{"heading":"Hola"}')).toEqual({ heading: 'Hola' });
  });

  it.each(['not json', '[1,2]', '"text"', 'null', ''])('Given %s, When parsed, Then an empty object is returned', (raw) => {
    expect(parseBlockConfig(raw)).toEqual({});
  });
});

describe('toPublicBlockNode', () => {
  it('Given a HEADER with heading and body, When projected, Then it becomes a SECTION node', () => {
    expect(toPublicBlockNode(block('HEADER', { heading: ' Servicios ', body: 'Lo que hago' }))).toMatchObject({
      id: 'blk-1',
      kind: 'SECTION',
      title: 'Servicios',
      body: 'Lo que hago',
      position: 3,
      isActive: true,
    });
  });

  it('Given a legacy HEADER with only text, When projected, Then text is used as the title', () => {
    expect(toPublicBlockNode(block('HEADER', { text: 'Legado' }))).toMatchObject({ kind: 'SECTION', title: 'Legado' });
  });

  it('Given a HEADER without any title, When projected, Then it is dropped', () => {
    expect(toPublicBlockNode(block('HEADER', { body: 'solo cuerpo' }))).toBeUndefined();
  });

  it('Given a MEDIA_EMBED with image, caption and link, When projected, Then every field is exposed', () => {
    expect(
      toPublicBlockNode(
        block('MEDIA_EMBED', {
          imageUrl: 'https://cdn.example.com/a.webp',
          caption: 'Entrevista',
          altText: 'Foto',
          linkUrl: 'https://example.com/ep1',
        }),
      ),
    ).toMatchObject({
      kind: 'MEDIA_EMBED',
      title: 'Entrevista',
      imageUrl: 'https://cdn.example.com/a.webp',
      altText: 'Foto',
      linkUrl: 'https://example.com/ep1',
      redirectSlug: 'https://example.com/ep1',
    });
  });

  it.each([{ caption: 'Sin imagen' }, { imageUrl: 'https://cdn.example.com/a.webp' }, { imageUrl: ' ', caption: ' ' }])(
    'Given the incomplete MEDIA_EMBED %j, When projected, Then it is dropped',
    (config) => {
      expect(toPublicBlockNode(block('MEDIA_EMBED', config))).toBeUndefined();
    },
  );

  it('Given a MEDIA_EMBED without link or alt text, When projected, Then optional fields are empty', () => {
    expect(
      toPublicBlockNode(block('MEDIA_EMBED', { imageUrl: 'https://cdn.example.com/a.webp', caption: 'Solo foto' })),
    ).toMatchObject({ redirectSlug: '', durationLabel: '', linkUrl: undefined });
  });

  it('Given a CONTACT with a label and channels, When projected, Then the channels are trimmed and exposed', () => {
    expect(
      toPublicBlockNode(block('CONTACT', { label: 'Contacto', email: ' a@b.co ', phone: '+591 7', website: 'https://b.co' })),
    ).toMatchObject({ kind: 'CONTACT', title: 'Contacto', email: 'a@b.co', phone: '+591 7', website: 'https://b.co' });
  });

  it('Given a CONTACT without a label, When projected, Then it is dropped', () => {
    expect(toPublicBlockNode(block('CONTACT', { email: 'a@b.co' }))).toBeUndefined();
  });

  it('Given an unknown block type, When projected, Then it is ignored', () => {
    expect(toPublicBlockNode(block('SOCIALS_GROUP', {}))).toBeUndefined();
  });
});

describe('DIVIDER projection', () => {
  it('Given a DIVIDER without configuration, When projected, Then it uses the defaults', () => {
    expect(toPublicBlockNode(block('DIVIDER', {}))).toMatchObject({
      kind: 'DIVIDER',
      title: 'Separador',
      style: 'SOLID',
      spacingPx: 20,
      label: undefined,
    });
  });

  it('Given a labelled dashed DIVIDER, When projected, Then style and label are normalised', () => {
    expect(toPublicBlockNode(block('DIVIDER', { style: ' dashed ', label: ' Mis redes ', spacingPx: 32 }))).toMatchObject({
      title: 'Mis redes',
      label: 'Mis redes',
      style: 'DASHED',
      spacingPx: 32,
    });
  });

  it.each([
    ['SPACE', 'SPACE'],
    ['dotted', 'SOLID'],
    [42, 'SOLID'],
  ])('Given the style %j, When projected, Then it renders as %s', (style, expected) => {
    expect(toPublicBlockNode(block('DIVIDER', { style }))).toMatchObject({ style: expected });
  });

  it.each([
    [1, 4],
    [4, 4],
    [20.6, 21],
    [64, 64],
    [4_294_967_300, 64],
    [-5, 4],
    ['40', 20],
    [Number.NaN, 20],
  ])('Given spacingPx %j, When projected, Then it is clamped to %i', (spacingPx, expected) => {
    expect(toPublicBlockNode(block('DIVIDER', { spacingPx }))).toMatchObject({ spacingPx: expected });
  });
});
