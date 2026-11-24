import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { DesignTokensBuilder } from '../src/domain/models/design-tokens.builder.js';
import { OutboxEvent } from '../src/domain/models/outbox-event.model.js';
import { Template } from '../src/domain/models/template.model.js';
import { EVENT_PUBLISHER } from '../src/domain/ports/event-publisher.port.js';
import {
  OUTBOX_REPOSITORY,
  type OutboxRepository,
} from '../src/domain/ports/outbox-repository.port.js';
import {
  TEMPLATE_REPOSITORY,
  type TemplateAdminFilter,
  type TemplateCatalogFilter,
  type TemplateRepository,
} from '../src/domain/ports/template-repository.port.js';
import {
  TEMPLATE_UNIT_OF_WORK,
  type TemplateUnitOfWork,
} from '../src/domain/ports/template-unit-of-work.port.js';
import {
  MONGO_CONNECTION,
  MONGO_OUTBOX_MODEL,
  MONGO_TEMPLATE_MODEL,
} from '../src/infrastructure/persistence/template-mongo.schema.js';

const ADMIN_ACCOUNT_ID = '550e8400-e29b-41d4-a716-446655440000';
const ADMIN_ROLE = 'ROLE_ADMIN';

class E2eInMemoryStore implements TemplateRepository, OutboxRepository {
  public readonly templates = new Map<string, Template>();
  public readonly outbox: OutboxEvent[] = [];

  public constructor() {
    const minimal = Template.createDraft({
      id: 'minimal',
      name: 'Minimalist Clean',
      description: 'Tema minimalista fundacional',
      category: 'MINIMAL',
      isPremium: false,
      previewImageUrl: 'https://assets.symbiolink.io/templates/minimal.webp',
      tokens: DesignTokensBuilder.createDefaultMinimal().build(),
    }).publish().template;
    this.templates.set('minimal', minimal);
  }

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
    this.templates.set(template.id.value, template);
  }

  public async save(item: Template | OutboxEvent): Promise<void> {
    if (item instanceof Template) {
      this.templates.set(item.id.value, item);
      return;
    }
    this.outbox.push(item);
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

describe('Templates REST & RFC 9457 (e2e)', () => {
  let app: INestApplication<App>;
  let store: E2eInMemoryStore;

  beforeEach(async () => {
    store = new E2eInMemoryStore();
    const uow: TemplateUnitOfWork = {
      executeInTransaction: async (work) =>
        work({ templates: store, outbox: store }),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MONGO_CONNECTION)
      .useValue({ close: async () => undefined })
      .overrideProvider(MONGO_TEMPLATE_MODEL)
      .useValue({})
      .overrideProvider(MONGO_OUTBOX_MODEL)
      .useValue({})
      .overrideProvider(TEMPLATE_REPOSITORY)
      .useValue(store)
      .overrideProvider(OUTBOX_REPOSITORY)
      .useValue(store)
      .overrideProvider(TEMPLATE_UNIT_OF_WORK)
      .useValue(uow)
      .overrideProvider(EVENT_PUBLISHER)
      .useValue({ publish: async () => undefined })
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('serves public catalog GET /api/v1/templates and GET /api/v1/templates/:code without auth headers', async () => {
    const listRes = await request(app.getHttpServer())
      .get('/api/v1/templates')
      .expect(200);
    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0].id).toBe('minimal');

    const detailRes = await request(app.getHttpServer())
      .get('/api/v1/templates/minimal')
      .expect(200);
    expect(detailRes.body.studioAlias).toBe('Minimalist Clean');

    const notFoundRes = await request(app.getHttpServer())
      .get('/api/v1/templates/non_existent')
      .expect(404);
    expect(notFoundRes.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(notFoundRes.body.code).toBe('ERR_TEMPLATE_NOT_FOUND_404');
  });

  it('enforces AdminRoleGuard on /api/v1/admin/templates/** with RFC 9457 401 and 403 responses', async () => {
    const unauthRes = await request(app.getHttpServer())
      .post('/api/v1/admin/templates')
      .send({})
      .expect(401);
    expect(unauthRes.headers['content-type']).toContain(
      'application/problem+json',
    );
    expect(unauthRes.body.code).toBe('ERR_UNAUTHENTICATED_401');

    const forbiddenRes = await request(app.getHttpServer())
      .post('/api/v1/admin/templates')
      .set('X-Account-Id', ADMIN_ACCOUNT_ID)
      .set('X-User-Role', 'ROLE_USER')
      .send({})
      .expect(403);
    expect(forbiddenRes.body.code).toBe('ERR_FORBIDDEN_403');
  });

  it('supports full admin lifecycle: create draft -> publish -> policy change outbox -> deactivate', async () => {
    const tokens = DesignTokensBuilder.createDefaultMinimal().build();

    const createRes = await request(app.getHttpServer())
      .post('/api/v1/admin/templates')
      .set('X-Account-Id', ADMIN_ACCOUNT_ID)
      .set('X-User-Role', ADMIN_ROLE)
      .send({
        id: 'creator_neon',
        name: 'Creator Neon',
        category: 'CREATOR',
        isPremium: false,
        tokens,
      })
      .expect(201);
    expect(createRes.body.active).toBe(false);
    expect(createRes.body.version).toBe(1);

    const publishRes = await request(app.getHttpServer())
      .patch('/api/v1/admin/templates/creator_neon/publish')
      .set('X-Account-Id', ADMIN_ACCOUNT_ID)
      .set('X-User-Role', ADMIN_ROLE)
      .send({})
      .expect(200);
    expect(publishRes.body.active).toBe(true);
    expect(publishRes.body.version).toBe(2);
    // Activating a draft changes the policy ms-profile projects, even for a free template.
    expect(store.outbox).toHaveLength(1);
    expect(store.outbox[0].eventType).toBe('template.policy.changed');
    expect(store.outbox[0].payload).toMatchObject({ isPremium: false, active: true, version: 2 });

    const promoteRes = await request(app.getHttpServer())
      .patch('/api/v1/admin/templates/creator_neon/publish')
      .set('X-Account-Id', ADMIN_ACCOUNT_ID)
      .set('X-User-Role', ADMIN_ROLE)
      .send({ isPremium: true })
      .expect(200);
    expect(promoteRes.body.isPremium).toBe(true);
    expect(promoteRes.body.version).toBe(3);
    expect(store.outbox).toHaveLength(2);
    expect(store.outbox[1].eventType).toBe('template.policy.changed');
    expect(store.outbox[1].payload).toMatchObject({ isPremium: true, active: true, version: 3 });

    const deactivateMinimal = await request(app.getHttpServer())
      .patch('/api/v1/admin/templates/minimal/deactivate')
      .set('X-Account-Id', ADMIN_ACCOUNT_ID)
      .set('X-User-Role', ADMIN_ROLE)
      .expect(409);
    expect(deactivateMinimal.body.code).toBe(
      'ERR_DEFAULT_TEMPLATE_DEACTIVATION_409',
    );

    const deactivateRes = await request(app.getHttpServer())
      .patch('/api/v1/admin/templates/creator_neon/deactivate')
      .set('X-Account-Id', ADMIN_ACCOUNT_ID)
      .set('X-User-Role', ADMIN_ROLE)
      .expect(200);
    expect(deactivateRes.body.active).toBe(false);
    expect(store.outbox).toHaveLength(3);
    expect(store.outbox[2].eventType).toBe('template.deactivated');
    expect(store.outbox[2].payload).toMatchObject({ templateId: 'creator_neon', version: 4 });

    const adminListRes = await request(app.getHttpServer())
      .get('/api/v1/admin/templates')
      .set('X-Account-Id', ADMIN_ACCOUNT_ID)
      .set('X-User-Role', ADMIN_ROLE)
      .expect(200);
    expect(adminListRes.body.map((t: { id: string }) => t.id)).toContain('creator_neon');

    const updateRes = await request(app.getHttpServer())
      .patch('/api/v1/admin/templates/creator_neon')
      .set('X-Account-Id', ADMIN_ACCOUNT_ID)
      .set('X-User-Role', ADMIN_ROLE)
      .send({ name: 'Creator Neon Edited', isPremium: false })
      .expect(200);
    expect(updateRes.body.name).toBe('Creator Neon Edited');
    expect(updateRes.body.isPremium).toBe(false);
    expect(updateRes.body.version).toBe(5);
  });
});
