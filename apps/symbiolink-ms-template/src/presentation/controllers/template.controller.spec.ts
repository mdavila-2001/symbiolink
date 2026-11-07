import type { GetTemplateByCodeUseCase } from '../../application/use-cases/get-template-by-code.use-case.js';
import type { ListTemplatesUseCase } from '../../application/use-cases/list-templates.use-case.js';
import { InvalidTemplateDataException } from '../../domain/exceptions/template-domain.exception.js';
import { DesignTokensBuilder } from '../../domain/models/design-tokens.builder.js';
import { TemplateController } from './template.controller.js';

describe('TemplateController', () => {
  const sampleView = {
    id: 'minimal',
    studioAlias: 'Minimalist Clean',
    name: 'Minimalist Clean',
    description: 'Tema minimalista',
    category: 'MINIMAL' as const,
    isPremium: false,
    active: true,
    version: 1,
    previewImageUrl: 'https://assets.symbiolink.io/templates/minimal.webp',
    tokens: DesignTokensBuilder.createDefaultMinimal().build(),
  };

  it('delegates GET /api/v1/templates with parsed category and isPremium query params', async () => {
    const listExecute = vi.fn().mockResolvedValue([sampleView]);
    const getExecute = vi.fn();
    const controller = new TemplateController(
      { execute: listExecute } as unknown as ListTemplatesUseCase,
      { execute: getExecute } as unknown as GetTemplateByCodeUseCase,
    );

    const all = await controller.listTemplates('ALL', 'false');
    expect(listExecute).toHaveBeenCalledWith({
      category: undefined,
      isPremium: false,
    });
    expect(all).toEqual([sampleView]);

    await controller.listTemplates('CREATOR', 'true');
    expect(listExecute).toHaveBeenLastCalledWith({
      category: 'CREATOR',
      isPremium: true,
    });

    expect(() => controller.listTemplates('INVALID_CAT', undefined)).toThrow(
      InvalidTemplateDataException,
    );
  });

  it('delegates GET /api/v1/templates/:code to GetTemplateByCodeUseCase', async () => {
    const getExecute = vi.fn().mockResolvedValue(sampleView);
    const controller = new TemplateController(
      { execute: vi.fn() } as unknown as ListTemplatesUseCase,
      { execute: getExecute } as unknown as GetTemplateByCodeUseCase,
    );

    const found = await controller.getTemplateByCode('minimal');
    expect(getExecute).toHaveBeenCalledWith('minimal');
    expect(found.id).toBe('minimal');
  });
});
