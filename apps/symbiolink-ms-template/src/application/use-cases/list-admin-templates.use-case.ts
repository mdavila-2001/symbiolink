import { Inject, Injectable } from '@nestjs/common';
import {
  TEMPLATE_REPOSITORY,
  type TemplateRepository,
} from '../../domain/ports/template-repository.port.js';
import type { ListAdminTemplatesQuery } from '../dto/template-commands.dto.js';
import {
  toTemplateViewDto,
  type TemplateViewDto,
} from '../dto/template-view.dto.js';

@Injectable()
export class ListAdminTemplatesUseCase {
  public constructor(
    @Inject(TEMPLATE_REPOSITORY)
    private readonly repository: TemplateRepository,
  ) {}

  public async execute(
    query: ListAdminTemplatesQuery = {},
  ): Promise<readonly TemplateViewDto[]> {
    const templates = await this.repository.findAllForAdmin({
      category: query.category,
      isPremium: query.isPremium,
      active: query.active,
    });
    return templates.map(toTemplateViewDto);
  }
}
