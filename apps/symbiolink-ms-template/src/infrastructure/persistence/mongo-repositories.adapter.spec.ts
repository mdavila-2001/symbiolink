import {
  InvalidTemplateDataException,
  TemplateAlreadyExistsException,
} from '../../domain/exceptions/template-domain.exception.js';
import { DesignTokensBuilder } from '../../domain/models/design-tokens.builder.js';
import { OutboxEvent } from '../../domain/models/outbox-event.model.js';
import { Template } from '../../domain/models/template.model.js';
import { MongoOutboxRepositoryAdapter } from './mongo-outbox-repository.adapter.js';
import { MongoTemplateRepositoryAdapter } from './mongo-template-repository.adapter.js';
import { TemplatePersistenceMapper } from './template-persistence.mapper.js';
import type {
  OutboxModelLike,
  TemplateModelLike,
} from './template-mongo.schema.js';

describe('MongoTemplateRepositoryAdapter & MongoOutboxRepositoryAdapter', () => {
  it('queries active catalog with filter and upserts template documents with optional session', async () => {
    const sample = Template.createDraft({
      id: 'minimal',
      name: 'Minimalist Clean',
      category: 'MINIMAL',
      isPremium: false,
      tokens: DesignTokensBuilder.createDefaultMinimal().build(),
    }).publish().template;
    const sampleDoc = TemplatePersistenceMapper.toDocument(sample);

    const execCatalog = vi.fn().mockResolvedValue([sampleDoc]);
    const sortCatalog = vi.fn().mockReturnValue({ exec: execCatalog });
    const leanCatalog = vi.fn().mockReturnValue({ sort: sortCatalog });
    const find = vi.fn().mockReturnValue({ lean: leanCatalog });

    const execOne = vi.fn().mockResolvedValue(sampleDoc);
    const leanOne = vi.fn().mockReturnValue({ exec: execOne });
    const findOne = vi.fn().mockReturnValue({ lean: leanOne });
    const updateOne = vi
      .fn()
      .mockReturnValue({ exec: vi.fn().mockResolvedValue({}) });
    const create = vi.fn().mockResolvedValue([sampleDoc]);

    const model: TemplateModelLike = { find, findOne, updateOne, create };
    const repo = new MongoTemplateRepositoryAdapter(model);

    const catalog = await repo.findActiveCatalog({
      category: 'MINIMAL',
      isPremium: false,
    });
    expect(find).toHaveBeenCalledWith(
      {
        active: true,
        category: 'MINIMAL',
        isPremium: false,
      },
      undefined,
      {},
    );
    expect(catalog).toHaveLength(1);
    expect(catalog[0].id.value).toBe('minimal');

    const adminList = await repo.findAllForAdmin({ active: false });
    expect(find).toHaveBeenCalledWith({ active: false }, undefined, {});
    expect(adminList).toHaveLength(1);

    const byId = await repo.findById('minimal');
    expect(byId?.id.value).toBe('minimal');

    await repo.create(sample);
    expect(create).toHaveBeenCalledWith([sampleDoc], {});

    await repo.save(sample);
    expect(updateOne).toHaveBeenCalledWith(
      { _id: 'minimal' },
      expect.objectContaining({ $set: expect.any(Object) }),
      {},
    );
  });

  it('maps MongoDB duplicate key (11000) to TemplateAlreadyExistsException and schema validation (121) to InvalidTemplateDataException', async () => {
    const sample = Template.createDraft({
      id: 'dup_slug',
      name: 'Duplicate Theme',
      category: 'DARK',
      isPremium: false,
      tokens: DesignTokensBuilder.createDefaultMinimal().build(),
    });

    const dupError = Object.assign(new Error('E11000 duplicate key error'), {
      code: 11000,
    });
    const schemaError = Object.assign(new Error('Document failed validation'), {
      code: 121,
    });

    const create = vi
      .fn()
      .mockRejectedValueOnce(dupError)
      .mockRejectedValueOnce(schemaError);
    const model: TemplateModelLike = {
      find: vi.fn(),
      findOne: vi.fn(),
      updateOne: vi.fn(),
      create,
    };
    const repo = new MongoTemplateRepositoryAdapter(model);

    await expect(repo.create(sample)).rejects.toThrow(
      TemplateAlreadyExistsException,
    );
    await expect(repo.create(sample)).rejects.toThrow(
      InvalidTemplateDataException,
    );
  });

  it('queries template_outbox with { publishedAt: null } sorted by { createdAt: 1 } to hit idx_outbox_pending_relay', async () => {
    const event = OutboxEvent.createDeactivated('creator', 3);
    const doc = TemplatePersistenceMapper.toOutboxDocument(event);

    const execPending = vi.fn().mockResolvedValue([doc]);
    const leanPending = vi.fn().mockReturnValue({ exec: execPending });
    const limitPending = vi.fn().mockReturnValue({ lean: leanPending });
    const sortPending = vi.fn().mockReturnValue({ limit: limitPending });
    const find = vi.fn().mockReturnValue({ sort: sortPending });
    const updateOne = vi
      .fn()
      .mockReturnValue({ exec: vi.fn().mockResolvedValue({}) });

    const model: OutboxModelLike = { find, updateOne };
    const repo = new MongoOutboxRepositoryAdapter(model);

    await repo.save(event);
    expect(updateOne).toHaveBeenCalledWith(
      { eventId: event.eventId },
      { $setOnInsert: expect.objectContaining({ publishedAt: null }) },
      expect.objectContaining({ upsert: true }),
    );

    const pending = await repo.findPending(25);
    expect(find).toHaveBeenCalledWith({ publishedAt: null }, undefined, {});
    expect(sortPending).toHaveBeenCalledWith({ createdAt: 1 });
    expect(limitPending).toHaveBeenCalledWith(25);
    expect(pending).toHaveLength(1);

    const publishedAt = new Date();
    await repo.markPublished(event.eventId, publishedAt);
    expect(updateOne).toHaveBeenLastCalledWith(
      { eventId: event.eventId },
      { $set: { publishedAt } },
      expect.any(Object),
    );
  });
});
