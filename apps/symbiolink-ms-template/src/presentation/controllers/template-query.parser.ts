import { InvalidTemplateDataException } from '../../domain/exceptions/template-domain.exception.js';
import {
  TEMPLATE_CATEGORIES,
  type TemplateCategory,
} from '../../domain/models/design-tokens.model.js';

export function parseCategoryFilter(
  raw?: string,
): TemplateCategory | undefined {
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

export function parseBooleanFilter(raw?: string): boolean | undefined {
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
