export type TemplateDomainErrorCode =
  | 'ERR_TEMPLATE_NOT_FOUND_404'
  | 'ERR_TEMPLATE_ALREADY_EXISTS_409'
  | 'ERR_DEFAULT_TEMPLATE_DEACTIVATION_409'
  | 'ERR_TEMPLATE_SLUG_INVALID_422'
  | 'ERR_INVALID_HEX_COLOR_422'
  | 'ERR_VALIDATION_422'
  | 'ERR_INTERNAL_500';

export interface TemplateDomainErrorMetadata {
  readonly code: TemplateDomainErrorCode;
  readonly typeSlug: string;
  readonly title: string;
  readonly message: string;
}

export abstract class TemplateDomainException extends Error {
  public readonly code: TemplateDomainErrorCode;
  public readonly typeSlug: string;
  public readonly title: string;

  protected constructor(metadata: TemplateDomainErrorMetadata) {
    super(metadata.message);
    this.name = new.target.name;
    this.code = metadata.code;
    this.typeSlug = metadata.typeSlug;
    this.title = metadata.title;
  }
}

export class TemplateNotFoundException extends TemplateDomainException {
  public constructor(templateId: string) {
    super({
      code: 'ERR_TEMPLATE_NOT_FOUND_404',
      typeSlug: 'template-not-found',
      title: 'Template Not Found',
      message: `Template '${templateId}' was not found.`,
    });
  }
}

export class TemplateAlreadyExistsException extends TemplateDomainException {
  public constructor(templateId: string) {
    super({
      code: 'ERR_TEMPLATE_ALREADY_EXISTS_409',
      typeSlug: 'template-already-exists',
      title: 'Template Already Exists',
      message: `Template '${templateId}' already exists.`,
    });
  }
}

export class DefaultTemplateDeactivationException extends TemplateDomainException {
  public constructor(templateId: string) {
    super({
      code: 'ERR_DEFAULT_TEMPLATE_DEACTIVATION_409',
      typeSlug: 'default-template-deactivation',
      title: 'Default Template Cannot Be Deactivated',
      message: `Fallback template '${templateId}' cannot be deactivated.`,
    });
  }
}

export class InvalidTemplateSlugException extends TemplateDomainException {
  public constructor(rawSlug: string) {
    super({
      code: 'ERR_TEMPLATE_SLUG_INVALID_422',
      typeSlug: 'invalid-template-slug',
      title: 'Invalid Template Slug',
      message: `Template slug '${rawSlug}' must match ^[a-z0-9_-]{3,64}$.`,
    });
  }
}

export class InvalidHexColorException extends TemplateDomainException {
  public constructor(rawHex: string) {
    super({
      code: 'ERR_INVALID_HEX_COLOR_422',
      typeSlug: 'invalid-hex-color',
      title: 'Invalid Hex Color',
      message: `Value '${rawHex}' is not a valid 6 or 8 digit hexadecimal color.`,
    });
  }
}

export class InvalidTemplateDataException extends TemplateDomainException {
  public constructor(reason: string) {
    super({
      code: 'ERR_VALIDATION_422',
      typeSlug: 'validation-error',
      title: 'Template Validation Failed',
      message: reason,
    });
  }
}

export class TemplatePersistenceException extends TemplateDomainException {
  public constructor(reason: string) {
    super({
      code: 'ERR_INTERNAL_500',
      typeSlug: 'internal-error',
      title: 'Internal Server Error',
      message: reason,
    });
  }
}
