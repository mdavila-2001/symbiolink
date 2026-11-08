import { DesignTokensBuilder } from '../../domain/models/design-tokens.builder.js';
import { OutboxEvent } from '../../domain/models/outbox-event.model.js';
import { Template } from '../../domain/models/template.model.js';
import { TemplatePersistenceMapper } from './template-persistence.mapper.js';

describe('TemplatePersistenceMapper', () => {
  it('maps undefined domain fields to null in MongoDB documents and back to undefined', () => {
    const draft = Template.createDraft({
      id: 'minimal_custom',
      name: 'Minimal Custom',
      category: 'MINIMAL',
      isPremium: false,
      tokens: DesignTokensBuilder.createDefaultMinimal().build(),
    });

    const doc = TemplatePersistenceMapper.toDocument(draft);
    expect(doc._id).toBe('minimal_custom');
    expect(doc.description).toBeNull();
    expect(doc.previewImageUrl).toBeNull();
    expect(doc.tokens.backgroundMedia).toBeNull();

    const rehydrated = TemplatePersistenceMapper.toDomain(doc);
    expect(rehydrated.id.value).toBe('minimal_custom');
    expect(rehydrated.description).toBeUndefined();
    expect(rehydrated.previewImageUrl).toBeUndefined();
    expect(rehydrated.tokens.backgroundMedia).toBeUndefined();
  });

  it('maps OutboxEvent to MongoDB outbox document with publishedAt null when pending', () => {
    const event = OutboxEvent.createPolicyChanged({
      templateId: 'creator',
      isPremium: true,
      active: true,
      version: 2,
    });

    const doc = TemplatePersistenceMapper.toOutboxDocument(event);
    expect(doc.eventId).toBe(event.eventId);
    expect(doc.publishedAt).toBeNull();

    const domainEvent = TemplatePersistenceMapper.toOutboxDomain(doc);
    expect(domainEvent.eventId).toBe(event.eventId);
    expect(domainEvent.publishedAt).toBeUndefined();
  });
});
