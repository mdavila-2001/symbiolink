import {
  DefaultTemplateDeactivationException,
  InvalidTemplateDataException,
  InvalidTemplateSlugException,
} from '../exceptions/template-domain.exception.js';
import { DesignTokensBuilder } from './design-tokens.builder.js';
import { Template } from './template.model.js';
import { FALLBACK_TEMPLATE_ID, TemplateId } from './template-id.model.js';

function createValidDraft(overrides?: {
  readonly id?: string;
  readonly isPremium?: boolean;
}) {
  return Template.createDraft({
    id: overrides?.id ?? 'neo_brutalist',
    name: 'Neo Brutalist',
    description: 'High contrast brutalist theme',
    category: 'CREATOR',
    isPremium: overrides?.isPremium ?? false,
    previewImageUrl: 'https://assets.symbiolink.io/templates/neo.webp',
    tokens: DesignTokensBuilder.createDefaultMinimal().build(),
  });
}

describe('Template Aggregate Root & Value Objects', () => {
  it('validates and normalizes TemplateId slugs and rejects invalid slugs', () => {
    const id = TemplateId.create('  Neo_Brutalist-01 ');
    expect(id.value).toBe('neo_brutalist-01');
    expect(id.isFallback()).toBe(false);
    expect(TemplateId.create(FALLBACK_TEMPLATE_ID).isFallback()).toBe(true);

    expect(() => TemplateId.create('ab')).toThrow(InvalidTemplateSlugException);
    expect(() => TemplateId.create('invalid slug!')).toThrow(
      InvalidTemplateSlugException,
    );
  });

  it('creates a new template as draft (active = false, version = 1) per Option A', () => {
    const draft = createValidDraft();

    expect(draft.id.value).toBe('neo_brutalist');
    expect(draft.active).toBe(false);
    expect(draft.version).toBe(1);
    expect(draft.isPremium).toBe(false);
    expect(draft.studioAlias).toBe('Neo Brutalist');
  });

  it('rejects invalid name or non-http previewImageUrl with InvalidTemplateDataException', () => {
    expect(() =>
      Template.createDraft({
        id: 'valid_slug',
        name: 'ab',
        category: 'MINIMAL',
        isPremium: false,
        tokens: DesignTokensBuilder.createDefaultMinimal().build(),
      }),
    ).toThrow(InvalidTemplateDataException);

    expect(() =>
      Template.createDraft({
        id: 'valid_slug',
        name: 'Valid Name',
        category: 'MINIMAL',
        isPremium: false,
        previewImageUrl: 'ftp://invalid-protocol.io/img.webp',
        tokens: DesignTokensBuilder.createDefaultMinimal().build(),
      }),
    ).toThrow(InvalidTemplateDataException);

    const mediaPreview = Template.createDraft({
      id: 'valid_media_slug',
      name: 'Media Preview Theme',
      category: 'CREATOR',
      isPremium: true,
      previewImageUrl: '/api/v1/media/files/123e4567-preview.webp',
      tokens: DesignTokensBuilder.createDefaultMinimal().build(),
    });
    expect(mediaPreview.previewImageUrl).toBe('/api/v1/media/files/123e4567-preview.webp');

    const uploadedPreview = Template.createDraft({
      id: 'valid_uploaded_slug',
      name: 'Uploaded Preview Theme',
      category: 'CREATOR',
      isPremium: true,
      previewImageUrl: '/api/v1/media/files/acc-1/prof-1/' + 'b'.repeat(64) + '.webp',
      tokens: DesignTokensBuilder.createDefaultMinimal().build(),
    });
    expect(uploadedPreview.previewImageUrl).toContain('/prof-1/');
    expect(() =>
      Template.createDraft({
        id: 'traversal_slug',
        name: 'Traversal Theme',
        category: 'CREATOR',
        isPremium: true,
        previewImageUrl: '/api/v1/media/files/../../etc/passwd',
        tokens: DesignTokensBuilder.createDefaultMinimal().build(),
      }),
    ).toThrow(InvalidTemplateDataException);
  });

  it('supports Prototype Pattern via cloneWith creating a draft with new identity', () => {
    const prototype = createValidDraft({ id: 'creator', isPremium: true });

    const cloned = prototype.cloneWith({
      id: 'creator_v2',
      name: 'Creator Edition V2',
      isPremium: false,
    });

    expect(cloned.id.value).toBe('creator_v2');
    expect(cloned.name).toBe('Creator Edition V2');
    expect(cloned.category).toBe('CREATOR');
    expect(cloned.isPremium).toBe(false);
    expect(cloned.active).toBe(false);
    expect(cloned.version).toBe(1);
    expect(cloned.tokens).toEqual(prototype.tokens);
  });

  it('emits template.policy.changed when a free draft is activated so ms-profile can project it', () => {
    const draft = createValidDraft({ id: 'aurora', isPremium: false });

    const outcome = draft.publish();

    expect(outcome.template.active).toBe(true);
    expect(outcome.template.version).toBe(2);
    expect(outcome.policyChangedEvent?.payload).toEqual({
      templateId: 'aurora',
      isPremium: false,
      active: true,
      version: 2,
    });
  });

  it('emits template.policy.changed again when a deactivated template is re-published', () => {
    const active = createValidDraft({ id: 'aurora' }).publish().template;
    const inactive = active.deactivate().template;

    const outcome = inactive.publish();

    expect(outcome.template.active).toBe(true);
    expect(outcome.template.version).toBe(4);
    expect(outcome.policyChangedEvent?.payload).toMatchObject({ active: true, version: 4 });
  });

  it('emits template.policy.changed when isPremium changes and stays silent on a no-op republish', () => {
    const draft = createValidDraft({ id: 'creator_pro', isPremium: false });

    const promoted = draft.publish({ isPremium: true });
    expect(promoted.template.active).toBe(true);
    expect(promoted.template.isPremium).toBe(true);
    expect(promoted.template.version).toBe(2);
    expect(promoted.policyChangedEvent).toBeDefined();
    expect(promoted.policyChangedEvent?.eventType).toBe(
      'template.policy.changed',
    );
    expect(promoted.policyChangedEvent?.aggregateId).toBe('creator_pro');
    expect(promoted.policyChangedEvent?.payload).toEqual({
      templateId: 'creator_pro',
      isPremium: true,
      active: true,
      version: 2,
    });

    const republishedSamePolicy = promoted.template.publish({
      isPremium: true,
    });
    expect(republishedSamePolicy.template.version).toBe(2);
    expect(republishedSamePolicy.policyChangedEvent).toBeUndefined();
  });

  it('deactivates an active template, increments version, and emits template.deactivated with fallback minimal', () => {
    const active = createValidDraft({ id: 'dark' }).publish().template;

    const outcome = active.deactivate();

    expect(outcome.template.active).toBe(false);
    expect(outcome.template.version).toBe(3);
    expect(outcome.deactivatedEvent?.eventType).toBe('template.deactivated');
    expect(outcome.deactivatedEvent?.payload).toEqual({
      templateId: 'dark',
      fallbackThemeId: 'minimal',
      version: 3,
    });
  });

  it('forbids deactivating the fallback minimal template with DefaultTemplateDeactivationException', () => {
    const minimal = createValidDraft({ id: FALLBACK_TEMPLATE_ID }).publish()
      .template;

    expect(() => minimal.deactivate()).toThrow(
      DefaultTemplateDeactivationException,
    );
  });

  it('updates draft without policy outbox event and emits template.policy.changed when active template changes isPremium', () => {
    const draft = createValidDraft({ id: 'editable_theme', isPremium: false });
    const draftUpdate = draft.updateDetails({
      name: 'Editable Updated',
      description: 'New description',
      isPremium: true,
    });
    expect(draftUpdate.template.name).toBe('Editable Updated');
    expect(draftUpdate.template.isPremium).toBe(true);
    expect(draftUpdate.template.version).toBe(2);
    expect(draftUpdate.policyChangedEvent).toBeUndefined();

    const active = draftUpdate.template.publish().template;
    const samePolicyUpdate = active.updateDetails({ name: 'Renamed Active' });
    expect(samePolicyUpdate.template.name).toBe('Renamed Active');
    expect(samePolicyUpdate.template.version).toBe(4);
    expect(samePolicyUpdate.policyChangedEvent).toBeUndefined();

    const policyUpdate = samePolicyUpdate.template.updateDetails({
      isPremium: false,
      category: 'MINIMAL',
    });
    expect(policyUpdate.template.isPremium).toBe(false);
    expect(policyUpdate.template.category).toBe('MINIMAL');
    expect(policyUpdate.template.version).toBe(5);
    expect(policyUpdate.policyChangedEvent?.payload).toEqual({
      templateId: 'editable_theme',
      isPremium: false,
      active: true,
      version: 5,
    });
  });
});
