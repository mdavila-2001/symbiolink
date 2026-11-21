import {
  DefaultTemplateDeactivationException,
  InvalidTemplateDataException,
} from '../exceptions/template-domain.exception.js';
import { DesignTokensBuilder } from './design-tokens.builder.js';
import {
  TEMPLATE_CATEGORIES,
  type DesignTokens,
  type TemplateCategory,
} from './design-tokens.model.js';
import { OutboxEvent } from './outbox-event.model.js';
import { TemplateId } from './template-id.model.js';

const MIN_NAME_LENGTH = 3;
const MAX_NAME_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 255;
const SAFE_PREVIEW_URL_PATTERN = /^(https?:\/\/.+|\/api\/v1\/media\/files\/(?!.*\.\.)[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*)$/;

export interface CreateTemplateDraftProps {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly category: TemplateCategory;
  readonly isPremium: boolean;
  readonly previewImageUrl?: string;
  readonly tokens: DesignTokens;
}

export interface RehydrateTemplateProps {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly category: TemplateCategory;
  readonly isPremium: boolean;
  readonly active: boolean;
  readonly version: number;
  readonly previewImageUrl?: string;
  readonly tokens: DesignTokens;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface CloneTemplateOverrides {
  readonly id: string;
  readonly name: string;
  readonly description?: string;
  readonly category?: TemplateCategory;
  readonly isPremium?: boolean;
  readonly previewImageUrl?: string;
  readonly tokens?: DesignTokens;
}

export interface PublishTemplateOptions {
  readonly isPremium?: boolean;
}

export interface PublishTemplateOutcome {
  readonly template: Template;
  readonly policyChangedEvent?: OutboxEvent;
}

export interface DeactivateTemplateOutcome {
  readonly template: Template;
  readonly deactivatedEvent?: OutboxEvent;
}

export interface UpdateTemplateProps {
  readonly name?: string;
  readonly description?: string;
  readonly category?: TemplateCategory;
  readonly isPremium?: boolean;
  readonly previewImageUrl?: string;
  readonly tokens?: DesignTokens;
}

export interface UpdateTemplateOutcome {
  readonly template: Template;
  readonly policyChangedEvent?: OutboxEvent;
}

interface ValidatedTemplateState {
  readonly id: TemplateId;
  readonly name: string;
  readonly description?: string;
  readonly category: TemplateCategory;
  readonly isPremium: boolean;
  readonly active: boolean;
  readonly version: number;
  readonly previewImageUrl?: string;
  readonly tokens: DesignTokens;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export class Template {
  public readonly id: TemplateId;
  public readonly name: string;
  public readonly description?: string;
  public readonly category: TemplateCategory;
  public readonly isPremium: boolean;
  public readonly active: boolean;
  public readonly version: number;
  public readonly previewImageUrl?: string;
  public readonly tokens: DesignTokens;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  private constructor(state: ValidatedTemplateState) {
    this.id = state.id;
    this.name = state.name;
    this.description = state.description;
    this.category = state.category;
    this.isPremium = state.isPremium;
    this.active = state.active;
    this.version = state.version;
    this.previewImageUrl = state.previewImageUrl;
    this.tokens = state.tokens;
    this.createdAt = state.createdAt;
    this.updatedAt = state.updatedAt;
  }

  public get studioAlias(): string {
    return this.name;
  }

  public static createDraft(props: CreateTemplateDraftProps): Template {
    const now = new Date();
    return Template.rehydrate({
      ...props,
      active: false,
      version: 1,
      createdAt: now,
      updatedAt: now,
    });
  }

  public static rehydrate(props: RehydrateTemplateProps): Template {
    const id = TemplateId.create(props.id);
    const name = Template.validateName(props.name);
    const description = Template.validateDescription(props.description);
    const category = Template.validateCategory(props.category);
    const previewImageUrl = Template.validatePreviewUrl(props.previewImageUrl);
    const tokens = DesignTokensBuilder.from(props.tokens).build();

    if (props.version < 1) {
      throw new InvalidTemplateDataException('version must be >= 1.');
    }

    return new Template({
      id,
      name,
      description,
      category,
      isPremium: Boolean(props.isPremium),
      active: Boolean(props.active),
      version: props.version,
      previewImageUrl,
      tokens,
      createdAt: props.createdAt,
      updatedAt: props.updatedAt,
    });
  }

  public cloneWith(overrides: CloneTemplateOverrides): Template {
    return Template.createDraft({
      id: overrides.id,
      name: overrides.name,
      description: overrides.description ?? this.description,
      category: overrides.category ?? this.category,
      isPremium: overrides.isPremium ?? this.isPremium,
      previewImageUrl: overrides.previewImageUrl ?? this.previewImageUrl,
      tokens: overrides.tokens ?? this.tokens,
    });
  }

  public publish(options?: PublishTemplateOptions): PublishTemplateOutcome {
    const nextIsPremium = options?.isPremium ?? this.isPremium;
    const policyChanged = nextIsPremium !== this.isPremium;
    const stateChanged = !this.active || policyChanged;
    const nextVersion = stateChanged ? this.version + 1 : this.version;
    const now = stateChanged ? new Date() : this.updatedAt;

    const updated = new Template({
      ...this.toState(),
      active: true,
      isPremium: nextIsPremium,
      version: nextVersion,
      updatedAt: now,
    });

    // ms-profile proyecta la política (`active`, `isPremium`, `version`): activar un borrador gratuito
    // también cambia esa política, aunque `isPremium` no cambie (ADR-015, enmienda 2026-11-18).
    if (!stateChanged) {
      return { template: updated };
    }

    const policyChangedEvent = OutboxEvent.createPolicyChanged(
      {
        templateId: updated.id.value,
        isPremium: updated.isPremium,
        active: updated.active,
        version: updated.version,
      },
      now,
    );
    return { template: updated, policyChangedEvent };
  }

  public deactivate(): DeactivateTemplateOutcome {
    if (this.id.isFallback()) {
      throw new DefaultTemplateDeactivationException(this.id.value);
    }
    if (!this.active) {
      return { template: this };
    }

    const now = new Date();
    const nextVersion = this.version + 1;
    const updated = new Template({
      ...this.toState(),
      active: false,
      version: nextVersion,
      updatedAt: now,
    });
    const deactivatedEvent = OutboxEvent.createDeactivated(
      updated.id.value,
      updated.version,
      now,
    );
    return { template: updated, deactivatedEvent };
  }

  public updateDetails(props: UpdateTemplateProps): UpdateTemplateOutcome {
    const now = new Date();
    const nextIsPremium = props.isPremium ?? this.isPremium;
    const updated = this.buildUpdatedTemplate(props, nextIsPremium, now);
    if (!this.active || nextIsPremium === this.isPremium) {
      return { template: updated };
    }
    const policyChangedEvent = OutboxEvent.createPolicyChanged(
      {
        templateId: updated.id.value,
        isPremium: updated.isPremium,
        active: updated.active,
        version: updated.version,
      },
      now,
    );
    return { template: updated, policyChangedEvent };
  }

  private buildUpdatedTemplate(
    props: UpdateTemplateProps,
    nextIsPremium: boolean,
    now: Date,
  ): Template {
    return new Template({
      ...this.toState(),
      name: props.name !== undefined ? Template.validateName(props.name) : this.name,
      description:
        props.description !== undefined
          ? Template.validateDescription(props.description)
          : this.description,
      category:
        props.category !== undefined ? Template.validateCategory(props.category) : this.category,
      isPremium: nextIsPremium,
      previewImageUrl:
        props.previewImageUrl !== undefined
          ? Template.validatePreviewUrl(props.previewImageUrl)
          : this.previewImageUrl,
      tokens:
        props.tokens !== undefined ? DesignTokensBuilder.from(props.tokens).build() : this.tokens,
      version: this.version + 1,
      updatedAt: now,
    });
  }

  private toState(): ValidatedTemplateState {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      category: this.category,
      isPremium: this.isPremium,
      active: this.active,
      version: this.version,
      previewImageUrl: this.previewImageUrl,
      tokens: this.tokens,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }

  private static validateName(raw: string): string {
    const trimmed = raw.trim();
    if (
      trimmed.length < MIN_NAME_LENGTH ||
      trimmed.length > MAX_NAME_LENGTH
    ) {
      throw new InvalidTemplateDataException(
        'Template name must be between 3 and 100 characters.',
      );
    }
    return trimmed;
  }

  private static validateDescription(raw?: string): string | undefined {
    if (raw === undefined) {
      return undefined;
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return undefined;
    }
    if (trimmed.length > MAX_DESCRIPTION_LENGTH) {
      throw new InvalidTemplateDataException(
        'Template description cannot exceed 255 characters.',
      );
    }
    return trimmed;
  }

  private static validateCategory(raw: TemplateCategory): TemplateCategory {
    if (!TEMPLATE_CATEGORIES.includes(raw)) {
      throw new InvalidTemplateDataException(
        `Invalid template category '${String(raw)}'.`,
      );
    }
    return raw;
  }

  private static validatePreviewUrl(raw?: string): string | undefined {
    if (raw === undefined) {
      return undefined;
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return undefined;
    }
    if (!SAFE_PREVIEW_URL_PATTERN.test(trimmed)) {
      throw new InvalidTemplateDataException(
        'previewImageUrl must start with http://, https:// or /api/v1/media/files/.',
      );
    }
    return trimmed;
  }
}
