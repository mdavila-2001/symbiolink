import { Inject, Injectable } from '@nestjs/common';
import {
  InvalidTemplateDataException,
  TemplateAlreadyExistsException,
  TemplateNotFoundException,
} from '../../domain/exceptions/template-domain.exception.js';
import { DesignTokensBuilder } from '../../domain/models/design-tokens.builder.js';
import { Template } from '../../domain/models/template.model.js';
import { TemplateId } from '../../domain/models/template-id.model.js';
import {
  TEMPLATE_REPOSITORY,
  type TemplateRepository,
} from '../../domain/ports/template-repository.port.js';
import type { CreateTemplateCommand } from '../dto/template-commands.dto.js';
import {
  toTemplateViewDto,
  type TemplateViewDto,
} from '../dto/template-view.dto.js';

@Injectable()
export class CreateTemplateUseCase {
  public constructor(
    @Inject(TEMPLATE_REPOSITORY)
    private readonly repository: TemplateRepository,
  ) {}

  public async execute(
    command: CreateTemplateCommand,
  ): Promise<TemplateViewDto> {
    const id = TemplateId.create(command.id);
    const existing = await this.repository.findById(id.value);
    if (existing) {
      throw new TemplateAlreadyExistsException(id.value);
    }

    const draft = await this.buildDraft(command, id.value);
    await this.repository.create(draft);
    return toTemplateViewDto(draft);
  }

  private async buildDraft(
    command: CreateTemplateCommand,
    normalizedId: string,
  ): Promise<Template> {
    if (command.prototypeId) {
      return this.cloneFromPrototype(command, normalizedId);
    }
    if (!command.category || !command.tokens) {
      throw new InvalidTemplateDataException(
        'category and tokens are required when prototypeId is not provided.',
      );
    }
    return Template.createDraft({
      id: normalizedId,
      name: command.name,
      description: command.description,
      category: command.category,
      isPremium: command.isPremium ?? false,
      previewImageUrl: command.previewImageUrl,
      tokens: DesignTokensBuilder.from(command.tokens).build(),
    });
  }

  private async cloneFromPrototype(
    command: CreateTemplateCommand,
    normalizedId: string,
  ): Promise<Template> {
    const prototypeId = TemplateId.create(command.prototypeId ?? '');
    const prototype = await this.repository.findById(prototypeId.value);
    if (!prototype) {
      throw new TemplateNotFoundException(prototypeId.value);
    }
    return prototype.cloneWith({
      id: normalizedId,
      name: command.name,
      description: command.description,
      category: command.category,
      isPremium: command.isPremium,
      previewImageUrl: command.previewImageUrl,
      tokens: command.tokens,
    });
  }
}
