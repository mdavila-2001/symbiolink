import { OutboxEvent } from '../../domain/models/outbox-event.model.js';
import { Template } from '../../domain/models/template.model.js';
import type {
  OutboxPersistenceDocument,
  TemplatePersistenceDocument,
} from './template-mongo.schema.js';

export class TemplatePersistenceMapper {
  public static toDocument(template: Template): TemplatePersistenceDocument {
    return {
      _id: template.id.value,
      name: template.name,
      description: template.description ?? null,
      category: template.category,
      isPremium: template.isPremium,
      active: template.active,
      version: template.version,
      previewImageUrl: template.previewImageUrl ?? null,
      tokens: {
        global: template.tokens.global,
        card: template.tokens.card,
        button: template.tokens.button,
        avatar: template.tokens.avatar,
        animation: template.tokens.animation,
        backgroundMedia: template.tokens.backgroundMedia ?? null,
        customCssVariables: template.tokens.customCssVariables,
      },
      createdAt: template.createdAt,
      updatedAt: template.updatedAt,
    };
  }

  public static toDomain(doc: TemplatePersistenceDocument): Template {
    return Template.rehydrate({
      id: doc._id,
      name: doc.name,
      description: doc.description ?? undefined,
      category: doc.category,
      isPremium: doc.isPremium,
      active: doc.active,
      version: doc.version,
      previewImageUrl: doc.previewImageUrl ?? undefined,
      tokens: {
        global: doc.tokens.global,
        card: doc.tokens.card,
        button: doc.tokens.button,
        avatar: doc.tokens.avatar,
        animation: doc.tokens.animation,
        backgroundMedia: doc.tokens.backgroundMedia ?? undefined,
        customCssVariables: doc.tokens.customCssVariables ?? {},
      },
      createdAt: new Date(doc.createdAt),
      updatedAt: new Date(doc.updatedAt),
    });
  }

  public static toOutboxDocument(
    event: OutboxEvent,
  ): OutboxPersistenceDocument {
    return {
      eventId: event.eventId,
      eventType: event.eventType,
      aggregateId: event.aggregateId,
      payload: event.payload,
      createdAt: event.createdAt,
      publishedAt: event.publishedAt ?? null,
    };
  }

  public static toOutboxDomain(doc: OutboxPersistenceDocument): OutboxEvent {
    return OutboxEvent.rehydrate({
      eventId: doc.eventId,
      eventType: doc.eventType,
      aggregateId: doc.aggregateId,
      payload: doc.payload,
      createdAt: new Date(doc.createdAt),
      publishedAt: doc.publishedAt ? new Date(doc.publishedAt) : undefined,
    });
  }
}
