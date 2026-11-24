import { Inject, Injectable } from '@nestjs/common';
import { TemplateNotFoundException } from '../../domain/exceptions/template-domain.exception.js';
import { TemplateId } from '../../domain/models/template-id.model.js';
import {
  TEMPLATE_UNIT_OF_WORK,
  type TemplateUnitOfWork,
} from '../../domain/ports/template-unit-of-work.port.js';
import {
  toTemplateViewDto,
  type TemplateViewDto,
} from '../dto/template-view.dto.js';

@Injectable()
export class DeactivateTemplateUseCase {
  public constructor(
    @Inject(TEMPLATE_UNIT_OF_WORK)
    private readonly unitOfWork: TemplateUnitOfWork,
  ) {}

  public async execute(rawId: string): Promise<TemplateViewDto> {
    const id = TemplateId.create(rawId);
    return this.unitOfWork.executeInTransaction(async ({ templates, outbox }) => {
      const current = await templates.findById(id.value);
      if (!current) {
        throw new TemplateNotFoundException(id.value);
      }

      const outcome = current.deactivate();
      await templates.save(outcome.template);
      if (outcome.deactivatedEvent) {
        await outbox.save(outcome.deactivatedEvent);
      }
      return toTemplateViewDto(outcome.template);
    });
  }
}
