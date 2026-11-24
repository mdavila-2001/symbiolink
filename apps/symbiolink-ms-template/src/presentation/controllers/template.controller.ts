import { Controller, Get, Param, Query } from '@nestjs/common';
import type { TemplateViewDto } from '../../application/dto/template-view.dto.js';
import { GetTemplateByCodeUseCase } from '../../application/use-cases/get-template-by-code.use-case.js';
import { ListTemplatesUseCase } from '../../application/use-cases/list-templates.use-case.js';
import {
  parseBooleanFilter,
  parseCategoryFilter,
} from './template-query.parser.js';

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
    const category = parseCategoryFilter(rawCategory);
    const isPremium = parseBooleanFilter(rawIsPremium);
    return this.listTemplatesUseCase.execute({ category, isPremium });
  }

  @Get(':code')
  public getTemplateByCode(
    @Param('code') code: string,
  ): Promise<TemplateViewDto> {
    return this.getTemplateByCodeUseCase.execute(code);
  }
}
