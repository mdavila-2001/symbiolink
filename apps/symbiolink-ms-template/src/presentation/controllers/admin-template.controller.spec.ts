import type { CreateTemplateUseCase } from '../../application/use-cases/create-template.use-case.js';
import type { DeactivateTemplateUseCase } from '../../application/use-cases/deactivate-template.use-case.js';
import type { PublishTemplateUseCase } from '../../application/use-cases/publish-template.use-case.js';
import { DesignTokensBuilder } from '../../domain/models/design-tokens.builder.js';
import { AdminTemplateController } from './admin-template.controller.js';

describe('AdminTemplateController', () => {
  const sampleTokens = DesignTokensBuilder.createDefaultMinimal().build();
  const sampleDraftView = {
    id: 'neo_creator',
    studioAlias: 'Neo Creator',
    name: 'Neo Creator',
    description: 'Draft template',
    category: 'CREATOR' as const,
    isPremium: false,
    active: false,
    version: 1,
    previewImageUrl: '',
    tokens: sampleTokens,
  };

  it('delegates POST /api/v1/admin/templates, PATCH publish, and PATCH deactivate', async () => {
    const createExecute = vi.fn().mockResolvedValue(sampleDraftView);
    const publishExecute = vi
      .fn()
      .mockResolvedValue({ ...sampleDraftView, active: true, version: 2 });
    const deactivateExecute = vi
      .fn()
      .mockResolvedValue({ ...sampleDraftView, active: false, version: 3 });

    const controller = new AdminTemplateController(
      { execute: createExecute } as unknown as CreateTemplateUseCase,
      { execute: publishExecute } as unknown as PublishTemplateUseCase,
      { execute: deactivateExecute } as unknown as DeactivateTemplateUseCase,
    );

    const created = await controller.createTemplate({
      id: 'neo_creator',
      name: 'Neo Creator',
      category: 'CREATOR',
      isPremium: false,
      tokens: sampleTokens,
    });
    expect(created.active).toBe(false);
    expect(createExecute).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'neo_creator' }),
    );

    const published = await controller.publishTemplate('neo_creator', {
      isPremium: true,
    });
    expect(published.active).toBe(true);
    expect(publishExecute).toHaveBeenCalledWith({
      id: 'neo_creator',
      isPremium: true,
    });

    const deactivated = await controller.deactivateTemplate('neo_creator');
    expect(deactivated.active).toBe(false);
    expect(deactivateExecute).toHaveBeenCalledWith('neo_creator');
  });
});
