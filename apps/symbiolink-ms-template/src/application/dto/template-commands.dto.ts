import type {
  DesignTokens,
  TemplateCategory,
} from '../../domain/models/design-tokens.model.js';

export interface ListTemplatesQuery {
  readonly category?: TemplateCategory;
  readonly isPremium?: boolean;
}

export interface ListAdminTemplatesQuery extends ListTemplatesQuery {
  readonly active?: boolean;
}

export interface CreateTemplateCommand {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly category?: TemplateCategory;
  readonly isPremium?: boolean;
  readonly previewImageUrl?: string;
  readonly tokens?: DesignTokens;
  readonly prototypeId?: string;
}

export interface UpdateTemplateCommand {
  readonly id: string;
  readonly name?: string;
  readonly description?: string;
  readonly category?: TemplateCategory;
  readonly isPremium?: boolean;
  readonly previewImageUrl?: string;
  readonly tokens?: DesignTokens;
}

export interface PublishTemplateCommand {
  readonly id: string;
  readonly isPremium?: boolean;
}
