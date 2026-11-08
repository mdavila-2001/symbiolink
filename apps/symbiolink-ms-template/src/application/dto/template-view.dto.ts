import type {
  DesignTokens,
  TemplateCategory,
} from '../../domain/models/design-tokens.model.js';
import type { Template } from '../../domain/models/template.model.js';

export interface TemplateViewDto {
  readonly id: string;
  readonly studioAlias: string;
  readonly name: string;
  readonly description: string;
  readonly category: TemplateCategory;
  readonly isPremium: boolean;
  readonly active: boolean;
  readonly version: number;
  readonly previewImageUrl: string;
  readonly tokens: DesignTokens;
}

export function toTemplateViewDto(template: Template): TemplateViewDto {
  return {
    id: template.id.value,
    studioAlias: template.studioAlias,
    name: template.name,
    description: template.description ?? '',
    category: template.category,
    isPremium: template.isPremium,
    active: template.active,
    version: template.version,
    previewImageUrl: template.previewImageUrl ?? '',
    tokens: template.tokens,
  };
}
