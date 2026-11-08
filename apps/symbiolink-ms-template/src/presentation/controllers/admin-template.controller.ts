import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import type { CreateTemplateCommand } from '../../application/dto/template-commands.dto.js';
import type { TemplateViewDto } from '../../application/dto/template-view.dto.js';
import { CreateTemplateUseCase } from '../../application/use-cases/create-template.use-case.js';
import { DeactivateTemplateUseCase } from '../../application/use-cases/deactivate-template.use-case.js';
import { PublishTemplateUseCase } from '../../application/use-cases/publish-template.use-case.js';
import { InvalidTemplateDataException } from '../../domain/exceptions/template-domain.exception.js';
import { AdminRoleGuard } from '../guards/admin-role.guard.js';

export interface PublishTemplateBodyDto {
  readonly isPremium?: boolean;
}

@Controller('api/v1/admin/templates')
@UseGuards(AdminRoleGuard)
export class AdminTemplateController {
  public constructor(
    private readonly createTemplateUseCase: CreateTemplateUseCase,
    private readonly publishTemplateUseCase: PublishTemplateUseCase,
    private readonly deactivateTemplateUseCase: DeactivateTemplateUseCase,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  public createTemplate(
    @Body() body: CreateTemplateCommand,
  ): Promise<TemplateViewDto> {
    if (!body || typeof body.id !== 'string' || typeof body.name !== 'string') {
      throw new InvalidTemplateDataException(
        'Request body must include string fields id and name.',
      );
    }
    return this.createTemplateUseCase.execute(body);
  }

  @Patch(':id/publish')
  public publishTemplate(
    @Param('id') id: string,
    @Body() body?: PublishTemplateBodyDto,
  ): Promise<TemplateViewDto> {
    if (
      body?.isPremium !== undefined &&
      typeof body.isPremium !== 'boolean'
    ) {
      throw new InvalidTemplateDataException('isPremium must be a boolean.');
    }
    return this.publishTemplateUseCase.execute({
      id,
      isPremium: body?.isPremium,
    });
  }

  @Patch(':id/deactivate')
  public deactivateTemplate(
    @Param('id') id: string,
  ): Promise<TemplateViewDto> {
    return this.deactivateTemplateUseCase.execute(id);
  }
}
