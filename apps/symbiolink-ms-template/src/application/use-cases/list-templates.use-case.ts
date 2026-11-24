import { Inject, Injectable } from '@nestjs/common';
import {
  TEMPLATE_REPOSITORY,
  type TemplateRepository,
} from '../../domain/ports/template-repository.port.js';
import type { ListTemplatesQuery } from '../dto/template-commands.dto.js';
import {
  toTemplateViewDto,
  type TemplateViewDto,
} from '../dto/template-view.dto.js';

@Injectable()
export class ListTemplatesUseCase {
  public constructor(
    @Inject(TEMPLATE_REPOSITORY)
    private readonly repository: TemplateRepository,
  ) {}

  public async execute(
    query: ListTemplatesQuery = {},
  ): Promise<readonly TemplateViewDto[]> {
    const templates = await this.repository.findActiveCatalog({
      category: query.category,
      isPremium: query.isPremium,
    });
    return templates.map(toTemplateViewDto);
  }
}
