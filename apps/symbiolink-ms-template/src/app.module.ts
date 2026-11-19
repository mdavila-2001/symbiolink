import { Inject, Injectable, OnModuleDestroy } from '@nestjs/common';
import mongoose, { type Connection } from 'mongoose';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { CreateTemplateUseCase } from './application/use-cases/create-template.use-case.js';
import { DeactivateTemplateUseCase } from './application/use-cases/deactivate-template.use-case.js';
import { GetTemplateByCodeUseCase } from './application/use-cases/get-template-by-code.use-case.js';
import { ListAdminTemplatesUseCase } from './application/use-cases/list-admin-templates.use-case.js';
import { ListTemplatesUseCase } from './application/use-cases/list-templates.use-case.js';
import { PublishTemplateUseCase } from './application/use-cases/publish-template.use-case.js';
import { RelayOutboxEventsUseCase } from './application/use-cases/relay-outbox-events.use-case.js';
import { UpdateTemplateUseCase } from './application/use-cases/update-template.use-case.js';
import { ProblemDetailsFilter } from './common/problem-details.filter.js';
import {
  loadTemplateConfig,
  TEMPLATE_CONFIG,
  type TemplateConfig,
} from './config/template.config.js';
import { EVENT_PUBLISHER } from './domain/ports/event-publisher.port.js';
import { OUTBOX_REPOSITORY } from './domain/ports/outbox-repository.port.js';
import { TEMPLATE_REPOSITORY } from './domain/ports/template-repository.port.js';
import { TEMPLATE_UNIT_OF_WORK } from './domain/ports/template-unit-of-work.port.js';
import { OutboxRelayService } from './infrastructure/messaging/outbox-relay.service.js';
import { RabbitMqEventPublisherAdapter } from './infrastructure/messaging/rabbitmq-event-publisher.adapter.js';
import { MongoOutboxRepositoryAdapter } from './infrastructure/persistence/mongo-outbox-repository.adapter.js';
import { MongoTemplateRepositoryAdapter } from './infrastructure/persistence/mongo-template-repository.adapter.js';
import { MongoUnitOfWorkAdapter } from './infrastructure/persistence/mongo-unit-of-work.adapter.js';
import {
  MONGO_CONNECTION,
  MONGO_OUTBOX_MODEL,
  MONGO_TEMPLATE_MODEL,
  outboxMongooseSchema,
  templateMongooseSchema,
} from './infrastructure/persistence/template-mongo.schema.js';
import { AdminTemplateCatalogController } from './presentation/controllers/admin-template-catalog.controller.js';
import { AdminTemplateController } from './presentation/controllers/admin-template.controller.js';
import { TemplateController } from './presentation/controllers/template.controller.js';
import { AdminRoleGuard } from './presentation/guards/admin-role.guard.js';
import { APP_FILTER } from '@nestjs/core';
import { Module } from '@nestjs/common';

@Injectable()
export class MongoConnectionLifecycle implements OnModuleDestroy {
  public constructor(
    @Inject(MONGO_CONNECTION)
    private readonly connection: Connection,
  ) {}

  public async onModuleDestroy(): Promise<void> {
    if (this.connection && typeof this.connection.close === 'function') {
      await this.connection.close();
    }
  }
}

@Module({
  controllers: [
    AppController,
    TemplateController,
    AdminTemplateController,
    AdminTemplateCatalogController,
  ],
  providers: [
    AppService,
    AdminRoleGuard,
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
    { provide: TEMPLATE_CONFIG, useFactory: () => loadTemplateConfig() },
    {
      provide: MONGO_CONNECTION,
      inject: [TEMPLATE_CONFIG],
      useFactory: (config: TemplateConfig): Connection =>
        mongoose.createConnection(config.mongoUri, {
          dbName: config.mongoDbName,
          autoCreate: false,
          autoIndex: false,
        }),
    },
    {
      provide: MONGO_TEMPLATE_MODEL,
      inject: [MONGO_CONNECTION],
      useFactory: (connection: Connection) =>
        connection.model('Template', templateMongooseSchema, 'templates'),
    },
    {
      provide: MONGO_OUTBOX_MODEL,
      inject: [MONGO_CONNECTION],
      useFactory: (connection: Connection) =>
        connection.model('TemplateOutbox', outboxMongooseSchema, 'template_outbox'),
    },
    MongoConnectionLifecycle,
    {
      provide: TEMPLATE_REPOSITORY,
      useClass: MongoTemplateRepositoryAdapter,
    },
    {
      provide: OUTBOX_REPOSITORY,
      useClass: MongoOutboxRepositoryAdapter,
    },
    {
      provide: TEMPLATE_UNIT_OF_WORK,
      useClass: MongoUnitOfWorkAdapter,
    },
    {
      provide: EVENT_PUBLISHER,
      useClass: RabbitMqEventPublisherAdapter,
    },
    ListTemplatesUseCase,
    ListAdminTemplatesUseCase,
    GetTemplateByCodeUseCase,
    CreateTemplateUseCase,
    UpdateTemplateUseCase,
    PublishTemplateUseCase,
    DeactivateTemplateUseCase,
    RelayOutboxEventsUseCase,
    OutboxRelayService,
  ],
})
export class AppModule {}
