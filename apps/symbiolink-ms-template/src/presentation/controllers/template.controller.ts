import { Controller, Get, Param, Query } from '@nestjs/common';
import type { TemplateViewDto } from '../../application/dto/template-view.dto.js';
import { GetTemplateByCodeUseCase } from '../../application/use-cases/get-template-by-code.use-case.js';
import { ListTemplatesUseCase } from '../../application/use-cases/list-templates.use-case.js';
import { InvalidTemplateDataException } from '../../domain/exceptions/template-domain.exception.js';
import {
  TEMPLATE_CATEGORIES,
  type TemplateCategory,
} from '../../domain/models/design-tokens.model.js';

@Controller('api/v1/templates')
export class TemplateController {
  public constructor(
    private readonly listTemplatesUseCase: ListTemplatesUseCase,
    private readonly getTemplateByCodeUseCase: GetTemplateByCodeUseCase,
  ) {}

  @Get()
  public listTemplates(
    @Query('category') rawCategory?: string,
    @Query('isPremium') rawIsPremium?: string,
  ): Promise<readonly TemplateViewDto[]> {
    const category = this.parseCategory(rawCategory);
    const isPremium = this.parseBoolean(rawIsPremium);
    return this.listTemplatesUseCase.execute({ category, isPremium });
  }

  @Get(':code')
  public getTemplateByCode(
    @Param('code') code: string,
  ): Promise<TemplateViewDto> {
    return this.getTemplateByCodeUseCase.execute(code);
  }

  private parseCategory(raw?: string): TemplateCategory | undefined {
    if (!raw || raw.trim().toUpperCase() === 'ALL') {
      return undefined;
    }
    const normalized = raw.trim().toUpperCase() as TemplateCategory;
    if (!TEMPLATE_CATEGORIES.includes(normalized)) {
      throw new InvalidTemplateDataException(
        `Invalid category filter '${raw}'.`,
      );
    }
    return normalized;
  }

  private parseBoolean(raw?: string): boolean | undefined {
    if (raw === undefined || raw.trim() === '') {
      return undefined;
    }
    const normalized = raw.trim().toLowerCase();
    if (normalized === 'true') {
      return true;
    }
    if (normalized === 'false') {
      return false;
    }
    throw new InvalidTemplateDataException(
      `Invalid boolean filter '${raw}'. Expected 'true' or 'false'.`,
    );
  }
}
