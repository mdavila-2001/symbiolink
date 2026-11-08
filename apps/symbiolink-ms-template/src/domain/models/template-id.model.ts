import { InvalidTemplateSlugException } from '../exceptions/template-domain.exception.js';

export const FALLBACK_TEMPLATE_ID = 'minimal';
const SLUG_PATTERN = /^[a-z0-9_-]{3,64}$/;

export class TemplateId {
  public readonly value: string;

  private constructor(value: string) {
    this.value = value;
  }

  public static create(raw: string): TemplateId {
    const normalized = raw.trim().toLowerCase();
    if (!SLUG_PATTERN.test(normalized)) {
      throw new InvalidTemplateSlugException(raw);
    }
    return new TemplateId(normalized);
  }

  public isFallback(): boolean {
    return this.value === FALLBACK_TEMPLATE_ID;
  }

  public equals(other: TemplateId): boolean {
    return this.value === other.value;
  }
}
