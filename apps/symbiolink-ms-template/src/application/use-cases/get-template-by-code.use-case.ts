import { Inject, Injectable } from '@nestjs/common';
import { TemplateNotFoundException } from '../../domain/exceptions/template-domain.exception.js';
import { TemplateId } from '../../domain/models/template-id.model.js';
import {
  TEMPLATE_REPOSITORY,
  type TemplateRepository,
} from '../../domain/ports/template-repository.port.js';
import {
  toTemplateViewDto,
  type TemplateViewDto,
} from '../dto/template-view.dto.js';

@Injectable()
export class GetTemplateByCodeUseCase {
  public constructor(
    @Inject(TEMPLATE_REPOSITORY)
    private readonly repository: TemplateRepository,
  ) {}

  public async execute(rawCode: string): Promise<TemplateViewDto> {
    const id = TemplateId.create(rawCode);
    const template = await this.repository.findActiveById(id.value);
    if (!template) {
      throw new TemplateNotFoundException(id.value);
    }
    return toTemplateViewDto(template);
  }
}
