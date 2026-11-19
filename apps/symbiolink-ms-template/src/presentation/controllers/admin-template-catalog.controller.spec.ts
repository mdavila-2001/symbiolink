import type { ListAdminTemplatesUseCase } from '../../application/use-cases/list-admin-templates.use-case.js';
import type { UpdateTemplateUseCase } from '../../application/use-cases/update-template.use-case.js';
import { InvalidTemplateDataException } from '../../domain/exceptions/template-domain.exception.js';
import { DesignTokensBuilder } from '../../domain/models/design-tokens.builder.js';
import { AdminTemplateCatalogController } from './admin-template-catalog.controller.js';

describe('AdminTemplateCatalogController', () => {
  const sampleTokens = DesignTokensBuilder.createDefaultMinimal().build();
  const sampleView = {
    id: 'neo_creator',
    studioAlias: 'Neo Creator',
    name: 'Neo Creator',
    description: 'Updated template',
    category: 'CREATOR' as const,
    isPremium: true,
    active: false,
    version: 2,
    previewImageUrl: '',
    tokens: sampleTokens,
  };

  it('delegates GET /api/v1/admin/templates with filters and PATCH /api/v1/admin/templates/:id', async () => {
    const listExecute = vi.fn().mockResolvedValue([sampleView]);
    const updateExecute = vi.fn().mockResolvedValue(sampleView);

    const controller = new AdminTemplateCatalogController(
      { execute: listExecute } as unknown as ListAdminTemplatesUseCase,
      { execute: updateExecute } as unknown as UpdateTemplateUseCase,
    );

    const listed = await controller.listAllTemplates('CREATOR', 'true', 'false');
    expect(listed).toHaveLength(1);
    expect(listExecute).toHaveBeenCalledWith({
      category: 'CREATOR',
      isPremium: true,
      active: false,
    });

    const updated = await controller.updateTemplate('neo_creator', {
      name: 'Neo Creator',
      isPremium: true,
    });
    expect(updated.version).toBe(2);
    expect(updateExecute).toHaveBeenCalledWith({
      id: 'neo_creator',
      name: 'Neo Creator',
      description: undefined,
      category: undefined,
      isPremium: true,
      previewImageUrl: undefined,
      tokens: undefined,
    });
  });

  it('rejects non-object body or invalid filter values', () => {
    const controller = new AdminTemplateCatalogController(
      { execute: vi.fn() } as unknown as ListAdminTemplatesUseCase,
      { execute: vi.fn() } as unknown as UpdateTemplateUseCase,
    );

    expect(() => controller.listAllTemplates('BAD_CAT')).toThrow(
      InvalidTemplateDataException,
    );
    expect(() =>
      controller.updateTemplate('neo_creator', { isPremium: 'yes' }),
    ).toThrow(InvalidTemplateDataException);
  });
});
