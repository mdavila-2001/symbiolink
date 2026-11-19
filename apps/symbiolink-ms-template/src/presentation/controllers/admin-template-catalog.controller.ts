import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import type { UpdateTemplateCommand } from '../../application/dto/template-commands.dto.js';
import type { TemplateViewDto } from '../../application/dto/template-view.dto.js';
import { ListAdminTemplatesUseCase } from '../../application/use-cases/list-admin-templates.use-case.js';
import { UpdateTemplateUseCase } from '../../application/use-cases/update-template.use-case.js';
import { InvalidTemplateDataException } from '../../domain/exceptions/template-domain.exception.js';
import type {
  DesignTokens,
  TemplateCategory,
} from '../../domain/models/design-tokens.model.js';
import { AdminRoleGuard } from '../guards/admin-role.guard.js';
import {
  parseBooleanFilter,
  parseCategoryFilter,
} from './template-query.parser.js';

export interface UpdateTemplateBodyDto {
  readonly name?: unknown;
  readonly description?: unknown;
  readonly category?: unknown;
  readonly isPremium?: unknown;
  readonly previewImageUrl?: unknown;
  readonly tokens?: unknown;
}

@Controller('api/v1/admin/templates')
@UseGuards(AdminRoleGuard)
export class AdminTemplateCatalogController {
  public constructor(
    private readonly listAdminTemplatesUseCase: ListAdminTemplatesUseCase,
    private readonly updateTemplateUseCase: UpdateTemplateUseCase,
  ) {}

  @Get()
  public listAllTemplates(
    @Query('category') rawCategory?: string,
    @Query('isPremium') rawIsPremium?: string,
    @Query('active') rawActive?: string,
  ): Promise<readonly TemplateViewDto[]> {
    return this.listAdminTemplatesUseCase.execute({
      category: parseCategoryFilter(rawCategory),
      isPremium: parseBooleanFilter(rawIsPremium),
      active: parseBooleanFilter(rawActive),
    });
  }

  @Patch(':id')
  public updateTemplate(
    @Param('id') id: string,
    @Body() body: UpdateTemplateBodyDto,
  ): Promise<TemplateViewDto> {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new InvalidTemplateDataException(
        'Request body must be a JSON object.',
      );
    }
    return this.updateTemplateUseCase.execute(buildUpdateCommand(id, body));
  }
}

function buildUpdateCommand(
  id: string,
  body: UpdateTemplateBodyDto,
): UpdateTemplateCommand {
  assertOptionalString(body.name, 'name');
  assertOptionalString(body.description, 'description');
  assertOptionalString(body.category, 'category');
  assertOptionalString(body.previewImageUrl, 'previewImageUrl');
  if (body.isPremium !== undefined && typeof body.isPremium !== 'boolean') {
    throw new InvalidTemplateDataException('isPremium must be a boolean.');
  }
  return {
    id,
    name: body.name as string | undefined,
    description: body.description as string | undefined,
    category: body.category as TemplateCategory | undefined,
    isPremium: body.isPremium,
    previewImageUrl: body.previewImageUrl as string | undefined,
    tokens: body.tokens as DesignTokens | undefined,
  };
}

function assertOptionalString(value: unknown, fieldName: string): void {
  if (value !== undefined && typeof value !== 'string') {
    throw new InvalidTemplateDataException(`${fieldName} must be a string.`);
  }
}
