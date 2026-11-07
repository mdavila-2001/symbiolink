import { Schema, type ClientSession } from 'mongoose';
import type {
  AnimationTokens,
  AvatarTokens,
  BackgroundMediaTokens,
  ButtonTokens,
  CardTokens,
  GlobalTokens,
  TemplateCategory,
} from '../../domain/models/design-tokens.model.js';
import type {
  TemplateIntegrationEventType,
  TemplateOutboxPayload,
} from '../../domain/models/outbox-event.model.js';

export const MONGO_CONNECTION = Symbol('MONGO_CONNECTION');
export const MONGO_TEMPLATE_MODEL = Symbol('MONGO_TEMPLATE_MODEL');
export const MONGO_OUTBOX_MODEL = Symbol('MONGO_OUTBOX_MODEL');

export interface TemplateTokensPersistenceDocument {
  readonly global: GlobalTokens;
  readonly card: CardTokens;
  readonly button: ButtonTokens;
  readonly avatar: AvatarTokens;
  readonly animation: AnimationTokens;
  readonly backgroundMedia: BackgroundMediaTokens | null;
  readonly customCssVariables: Readonly<Record<string, string>>;
}

export interface TemplatePersistenceDocument {
  readonly _id: string;
  readonly name: string;
  readonly description: string | null;
  readonly category: TemplateCategory;
  readonly isPremium: boolean;
  readonly active: boolean;
  readonly version: number;
  readonly previewImageUrl: string | null;
  readonly tokens: TemplateTokensPersistenceDocument;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

export interface OutboxPersistenceDocument {
  readonly eventId: string;
  readonly eventType: TemplateIntegrationEventType;
  readonly aggregateId: string;
  readonly payload: TemplateOutboxPayload;
  readonly createdAt: Date;
  readonly publishedAt: Date | null;
}

export interface SessionQueryOptions {
  readonly session?: ClientSession;
  readonly upsert?: boolean;
}

export interface TemplateModelLike {
  find(
    filter: Record<string, unknown>,
    projection?: unknown,
    options?: SessionQueryOptions,
  ): {
    lean(): {
      sort(order: Record<string, 1 | -1>): {
        exec(): Promise<TemplatePersistenceDocument[]>;
      };
    };
  };
  findOne(
    filter: Record<string, unknown>,
    projection?: unknown,
    options?: SessionQueryOptions,
  ): {
    lean(): {
      exec(): Promise<TemplatePersistenceDocument | null>;
    };
  };
  updateOne(
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
    options?: SessionQueryOptions,
  ): {
    exec(): Promise<unknown>;
  };
  create(
    docs: readonly TemplatePersistenceDocument[],
    options?: SessionQueryOptions,
  ): Promise<unknown>;
}

export interface OutboxModelLike {
  find(
    filter: Record<string, unknown>,
    projection?: unknown,
    options?: SessionQueryOptions,
  ): {
    sort(order: Record<string, 1 | -1>): {
      limit(limit: number): {
        lean(): {
          exec(): Promise<OutboxPersistenceDocument[]>;
        };
      };
    };
  };
  updateOne(
    filter: Record<string, unknown>,
    update: Record<string, unknown>,
    options?: SessionQueryOptions,
  ): {
    exec(): Promise<unknown>;
  };
}

export const templateMongooseSchema = new Schema<TemplatePersistenceDocument>(
  {
    _id: { type: String, required: true },
    name: { type: String, required: true },
    description: { type: String, default: null },
    category: { type: String, required: true },
    isPremium: { type: Boolean, required: true },
    active: { type: Boolean, required: true },
    version: { type: Number, required: true },
    previewImageUrl: { type: String, default: null },
    tokens: { type: Schema.Types.Mixed, required: true },
    createdAt: { type: Date, required: true },
    updatedAt: { type: Date, required: true },
  },
  {
    collection: 'templates',
    versionKey: false,
  },
);

export const outboxMongooseSchema = new Schema<OutboxPersistenceDocument>(
  {
    eventId: { type: String, required: true, unique: true },
    eventType: { type: String, required: true },
    aggregateId: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    createdAt: { type: Date, required: true },
    publishedAt: { type: Date, default: null },
  },
  {
    collection: 'template_outbox',
    versionKey: false,
  },
);
