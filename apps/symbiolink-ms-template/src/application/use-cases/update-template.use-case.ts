import { Inject, Injectable } from '@nestjs/common';
import { TemplateNotFoundException } from '../../domain/exceptions/template-domain.exception.js';
import { TemplateId } from '../../domain/models/template-id.model.js';
import {
  TEMPLATE_UNIT_OF_WORK,
  type TemplateUnitOfWork,
} from '../../domain/ports/template-unit-of-work.port.js';
import type { UpdateTemplateCommand } from '../dto/template-commands.dto.js';
import {
  toTemplateViewDto,
  type TemplateViewDto,
} from '../dto/template-view.dto.js';

@Injectable()
export class UpdateTemplateUseCase {
  public constructor(
    @Inject(TEMPLATE_UNIT_OF_WORK)
    private readonly unitOfWork: TemplateUnitOfWork,
  ) {}

  public async execute(
    command: UpdateTemplateCommand,
  ): Promise<TemplateViewDto> {
    const id = TemplateId.create(command.id);
    return this.unitOfWork.executeInTransaction(async ({ templates, outbox }) => {
      const current = await templates.findById(id.value);
      if (!current) {
        throw new TemplateNotFoundException(id.value);
      }
      const outcome = current.updateDetails({
        name: command.name,
        description: command.description,
        category: command.category,
        isPremium: command.isPremium,
        previewImageUrl: command.previewImageUrl,
        tokens: command.tokens,
      });
      await templates.save(outcome.template);
      if (outcome.policyChangedEvent) {
        await outbox.save(outcome.policyChangedEvent);
      }
      return toTemplateViewDto(outcome.template);
    });
  }
}
