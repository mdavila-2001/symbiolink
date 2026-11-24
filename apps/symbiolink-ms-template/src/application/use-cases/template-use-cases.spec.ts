import {
  DefaultTemplateDeactivationException,
  TemplateAlreadyExistsException,
  TemplateNotFoundException,
} from '../../domain/exceptions/template-domain.exception.js';
import { DesignTokensBuilder } from '../../domain/models/design-tokens.builder.js';
import { OutboxEvent } from '../../domain/models/outbox-event.model.js';
import { Template } from '../../domain/models/template.model.js';
import type { EventPublisher } from '../../domain/ports/event-publisher.port.js';
import type { OutboxRepository } from '../../domain/ports/outbox-repository.port.js';
import type {
  TemplateAdminFilter,
  TemplateCatalogFilter,
  TemplateRepository,
} from '../../domain/ports/template-repository.port.js';
import type { TemplateUnitOfWork } from '../../domain/ports/template-unit-of-work.port.js';
import { CreateTemplateUseCase } from './create-template.use-case.js';
import { DeactivateTemplateUseCase } from './deactivate-template.use-case.js';
import { GetTemplateByCodeUseCase } from './get-template-by-code.use-case.js';
import { ListAdminTemplatesUseCase } from './list-admin-templates.use-case.js';
import { ListTemplatesUseCase } from './list-templates.use-case.js';
import { PublishTemplateUseCase } from './publish-template.use-case.js';
import { RelayOutboxEventsUseCase } from './relay-outbox-events.use-case.js';
import { UpdateTemplateUseCase } from './update-template.use-case.js';

class InMemoryTemplateStore implements TemplateRepository, OutboxRepository {
  public readonly templates = new Map<string, Template>();
  public readonly outbox: OutboxEvent[] = [];

  public async findActiveCatalog(
    filter: TemplateCatalogFilter,
  ): Promise<readonly Template[]> {
    return this.findAllForAdmin({ ...filter, active: true });
  }

  public async findAllForAdmin(
    filter: TemplateAdminFilter = {},
  ): Promise<readonly Template[]> {
    return [...this.templates.values()].filter((t) => {
      if (filter.active !== undefined && t.active !== filter.active) return false;
      if (filter.category && t.category !== filter.category) return false;
      if (filter.isPremium !== undefined && t.isPremium !== filter.isPremium) {
        return false;
      }
      return true;
    });
  }

  public async findActiveById(id: string): Promise<Template | undefined> {
    const found = this.templates.get(id);
    return found?.active ? found : undefined;
  }

  public async findById(id: string): Promise<Template | undefined> {
    return this.templates.get(id);
  }

  public async create(template: Template): Promise<void> {
    if (this.templates.has(template.id.value)) {
      throw new TemplateAlreadyExistsException(template.id.value);
    }
    this.templates.set(template.id.value, template);
  }

  public async save(templateOrEvent: Template | OutboxEvent): Promise<void> {
    if (templateOrEvent instanceof Template) {
      this.templates.set(templateOrEvent.id.value, templateOrEvent);
      return;
    }
    this.outbox.push(templateOrEvent);
  }

  public async findPending(limit: number): Promise<readonly OutboxEvent[]> {
    return this.outbox
      .filter((e) => e.publishedAt === undefined)
      .slice(0, limit);
  }

  public async markPublished(
    eventId: string,
    publishedAt: Date,
  ): Promise<void> {
    const idx = this.outbox.findIndex((e) => e.eventId === eventId);
    if (idx >= 0) {
      const current = this.outbox[idx];
      this.outbox[idx] = OutboxEvent.rehydrate({
        eventId: current.eventId,
        eventType: current.eventType,
        aggregateId: current.aggregateId,
        payload: current.payload,
        createdAt: current.createdAt,
        publishedAt,
      });
    }
  }
}

function buildTestHarness() {
  const store = new InMemoryTemplateStore();
  const unitOfWork: TemplateUnitOfWork = {
    executeInTransaction: async (work) =>
      work({ templates: store, outbox: store }),
  };
  const publishedEvents: OutboxEvent[] = [];
  const publisher: EventPublisher = {
    publish: async (event) => {
      publishedEvents.push(event);
    },
  };
  return { store, unitOfWork, publisher, publishedEvents };
}

describe('Template Application Use Cases', () => {
  it('creates a draft template with active=false and rejects duplicates', async () => {
    const { store } = buildTestHarness();
    const createUseCase = new CreateTemplateUseCase(store);
    const defaultTokens = DesignTokensBuilder.createDefaultMinimal().build();

    const created = await createUseCase.execute({
      id: 'dark_emerald',
      name: 'Dark Emerald',
      description: 'High contrast emerald theme',
      category: 'DARK',
      isPremium: false,
      previewImageUrl: 'https://assets.symbiolink.io/templates/dark.webp',
      tokens: defaultTokens,
    });

    expect(created.id).toBe('dark_emerald');
    expect(created.active).toBe(false);
    expect(created.version).toBe(1);

    await expect(
      createUseCase.execute({
        id: 'dark_emerald',
        name: 'Duplicate',
        category: 'DARK',
        isPremium: false,
        tokens: defaultTokens,
      }),
    ).rejects.toThrow(TemplateAlreadyExistsException);

    const results = await Promise.allSettled([
      createUseCase.execute({
        id: 'concurrent_slug',
        name: 'First Concurrent',
        category: 'DARK',
        isPremium: false,
        tokens: defaultTokens,
      }),
      createUseCase.execute({
        id: 'concurrent_slug',
        name: 'Second Concurrent',
        category: 'DARK',
        isPremium: false,
        tokens: defaultTokens,
      }),
    ]);
    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
  });

  it('clones from an existing prototype template when prototypeId is provided', async () => {
    const { store } = buildTestHarness();
    const createUseCase = new CreateTemplateUseCase(store);
    const defaultTokens = DesignTokensBuilder.createDefaultMinimal().build();

    await createUseCase.execute({
      id: 'creator_base',
      name: 'Creator Base',
      category: 'CREATOR',
      isPremium: true,
      tokens: defaultTokens,
    });

    const cloned = await createUseCase.execute({
      id: 'creator_clone',
      name: 'Creator Clone',
      prototypeId: 'creator_base',
    });

    expect(cloned.id).toBe('creator_clone');
    expect(cloned.category).toBe('CREATOR');
    expect(cloned.isPremium).toBe(true);
    expect(cloned.active).toBe(false);
  });

  it('publishes a template and records template.policy.changed on every effective policy change', async () => {
    const { store, unitOfWork } = buildTestHarness();
    const createUseCase = new CreateTemplateUseCase(store);
    const publishUseCase = new PublishTemplateUseCase(unitOfWork);

    await createUseCase.execute({
      id: 'minimal_plus',
      name: 'Minimal Plus',
      category: 'MINIMAL',
      isPremium: false,
      tokens: DesignTokensBuilder.createDefaultMinimal().build(),
    });

    const activatedFree = await publishUseCase.execute({
      id: 'minimal_plus',
    });
    expect(activatedFree.active).toBe(true);
    expect(activatedFree.version).toBe(2);
    expect(store.outbox).toHaveLength(1);
    expect(store.outbox[0].eventType).toBe('template.policy.changed');

    const promotedToPremium = await publishUseCase.execute({
      id: 'minimal_plus',
      isPremium: true,
    });
    expect(promotedToPremium.isPremium).toBe(true);
    expect(promotedToPremium.version).toBe(3);
    expect(store.outbox).toHaveLength(2);
    expect(store.outbox[1].eventType).toBe('template.policy.changed');

    await publishUseCase.execute({ id: 'minimal_plus', isPremium: true });
    expect(store.outbox).toHaveLength(2);
  });

  it('lists and fetches only active templates for public catalog queries', async () => {
    const { store, unitOfWork } = buildTestHarness();
    const createUseCase = new CreateTemplateUseCase(store);
    const publishUseCase = new PublishTemplateUseCase(unitOfWork);
    const listUseCase = new ListTemplatesUseCase(store);
    const getByCodeUseCase = new GetTemplateByCodeUseCase(store);
    const tokens = DesignTokensBuilder.createDefaultMinimal().build();

    await createUseCase.execute({
      id: 'draft_only',
      name: 'Draft Theme',
      category: 'DARK',
      isPremium: false,
      tokens,
    });
    await createUseCase.execute({
      id: 'active_pro',
      name: 'Active Pro',
      category: 'PROFESSIONAL',
      isPremium: true,
      tokens,
    });
    await publishUseCase.execute({ id: 'active_pro' });

    const list = await listUseCase.execute({ category: 'PROFESSIONAL' });
    expect(list).toHaveLength(1);
    expect(list[0].id).toBe('active_pro');

    await expect(getByCodeUseCase.execute('draft_only')).rejects.toThrow(
      TemplateNotFoundException,
    );
    const found = await getByCodeUseCase.execute('active_pro');
    expect(found.name).toBe('Active Pro');
  });

  it('deactivates a template, records template.deactivated, and relays outbox events', async () => {
    const { store, unitOfWork, publisher, publishedEvents } =
      buildTestHarness();
    const createUseCase = new CreateTemplateUseCase(store);
    const publishUseCase = new PublishTemplateUseCase(unitOfWork);
    const deactivateUseCase = new DeactivateTemplateUseCase(unitOfWork);
    const relayUseCase = new RelayOutboxEventsUseCase(store, publisher);
    const tokens = DesignTokensBuilder.createDefaultMinimal().build();

    await createUseCase.execute({
      id: 'minimal',
      name: 'Minimalist Clean',
      category: 'MINIMAL',
      isPremium: false,
      tokens,
    });
    await publishUseCase.execute({ id: 'minimal' });
    await expect(deactivateUseCase.execute('minimal')).rejects.toThrow(
      DefaultTemplateDeactivationException,
    );

    await createUseCase.execute({
      id: 'creator_v1',
      name: 'Creator V1',
      category: 'CREATOR',
      isPremium: true,
      tokens,
    });
    await publishUseCase.execute({ id: 'creator_v1' });
    const deactivated = await deactivateUseCase.execute('creator_v1');

    expect(deactivated.active).toBe(false);
    expect(store.outbox).toHaveLength(3);
    expect(store.outbox.map((event) => event.eventType)).toEqual([
      'template.policy.changed',
      'template.policy.changed',
      'template.deactivated',
    ]);

    const relayedCount = await relayUseCase.execute(10);
    expect(relayedCount).toBe(3);
    expect(publishedEvents).toHaveLength(3);
    expect(await store.findPending(10)).toHaveLength(0);
  });

  it('lists all templates for admin including drafts/inactive and updates metadata transactionally', async () => {
    const { store, unitOfWork } = buildTestHarness();
    const createUseCase = new CreateTemplateUseCase(store);
    const publishUseCase = new PublishTemplateUseCase(unitOfWork);
    const deactivateUseCase = new DeactivateTemplateUseCase(unitOfWork);
    const listAdminUseCase = new ListAdminTemplatesUseCase(store);
    const updateUseCase = new UpdateTemplateUseCase(unitOfWork);
    const tokens = DesignTokensBuilder.createDefaultMinimal().build();

    await createUseCase.execute({
      id: 'draft_admin',
      name: 'Draft Admin',
      category: 'CREATOR',
      isPremium: false,
      tokens,
    });
    await createUseCase.execute({
      id: 'active_admin',
      name: 'Active Admin',
      category: 'DARK',
      isPremium: true,
      tokens,
    });
    await publishUseCase.execute({ id: 'active_admin' });
    await deactivateUseCase.execute('active_admin');

    const all = await listAdminUseCase.execute();
    expect(all.map((item) => item.id)).toEqual(['draft_admin', 'active_admin']);
    const inactiveOnly = await listAdminUseCase.execute({ active: false });
    expect(inactiveOnly).toHaveLength(2);

    await publishUseCase.execute({ id: 'active_admin' });
    const updated = await updateUseCase.execute({
      id: 'active_admin',
      name: 'Active Admin V2',
      isPremium: false,
    });
    expect(updated.name).toBe('Active Admin V2');
    expect(updated.isPremium).toBe(false);
    expect(store.outbox.at(-1)?.eventType).toBe('template.policy.changed');

    await expect(
      updateUseCase.execute({ id: 'missing_slug', name: 'Missing' }),
    ).rejects.toThrow(TemplateNotFoundException);
  });
});
