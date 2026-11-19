import type {
  BackgroundMediaTokens,
  TemplateCategory,
  TemplateCategoryFilter,
  TemplateTokens,
} from './theme-template.model';

export interface TemplateCatalogQuery {
  readonly category?: TemplateCategoryFilter;
  readonly isPremium?: boolean;
}

export interface TemplateTokensDto extends Omit<TemplateTokens, 'backgroundMedia'> {
  readonly backgroundMedia?: BackgroundMediaTokens | null;
}

/** DTO que devuelven los endpoints públicos y administrativos de ms-template. */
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
  readonly tokens: TemplateTokensDto;
}

export interface CreateTemplateCommand {
  readonly id: string;
  readonly studioAlias?: string;
  readonly name: string;
  readonly description?: string;
  readonly category?: TemplateCategory;
  readonly isPremium?: boolean;
  readonly previewImageUrl?: string;
  readonly tokens?: Partial<TemplateTokensDto>;
}

export interface PublishTemplateBodyDto {
  readonly isPremium?: boolean;
}

export interface UpdateTemplateCommand {
  readonly studioAlias?: string;
  readonly name?: string;
  readonly description?: string;
  readonly category?: TemplateCategory;
  readonly isPremium?: boolean;
  readonly previewImageUrl?: string;
  readonly tokens?: Partial<TemplateTokensDto>;
}
