import type { TemplateCategory } from '../models/design-tokens.model.js';
import type { Template } from '../models/template.model.js';

export const TEMPLATE_REPOSITORY = Symbol('TEMPLATE_REPOSITORY');

export interface TemplateCatalogFilter {
  readonly category?: TemplateCategory;
  readonly isPremium?: boolean;
}

export interface TemplateAdminFilter extends TemplateCatalogFilter {
  readonly active?: boolean;
}

export interface TemplateRepository {
  findActiveCatalog(filter: TemplateCatalogFilter): Promise<readonly Template[]>;
  findAllForAdmin(filter?: TemplateAdminFilter): Promise<readonly Template[]>;
  findActiveById(id: string): Promise<Template | undefined>;
  findById(id: string): Promise<Template | undefined>;
  create(template: Template): Promise<void>;
  save(template: Template): Promise<void>;
}
