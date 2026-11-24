import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { ConsumeVisitEventUseCase } from './application/use-cases/consume-visit-event.use-case.js';
import { GetDashboardUseCase } from './application/use-cases/get-dashboard.use-case.js';
import { RecordClickUseCase } from './application/use-cases/record-click.use-case.js';
import { RecordVisitUseCase } from './application/use-cases/record-visit.use-case.js';
import { SaveProfileMappingUseCase } from './application/use-cases/save-profile-mapping.use-case.js';
import { SyncAccountEntitlementsUseCase } from './application/use-cases/sync-account-entitlements.use-case.js';
import {
  ANALYTICS_REPOSITORY,
  INBOX_TRANSACTION_EXECUTOR,
  type AnalyticsRepository,
} from './domain/ports/analytics-repository.port.js';
import {
  VISIT_EVENT_PUBLISHER,
  type VisitEventPublisher,
} from './domain/ports/visit-event-publisher.port.js';
import {
  ANALYTICS_INBOUND_HANDLERS,
  AmqpConsumerAdapter,
} from './infrastructure/messaging/amqp-consumer.adapter.js';
import { AmqpVisitPublisherAdapter } from './infrastructure/messaging/amqp-visit-publisher.adapter.js';
import {
  DB_POOL,
  createDbPool,
} from './infrastructure/persistence/database.provider.js';
import { PostgresAnalyticsAdapter } from './infrastructure/persistence/postgres-analytics.adapter.js';
import { AnalyticsController } from './presentation/controllers/analytics.controller.js';
import { ProblemDetailsFilter } from './presentation/filters/problem-details.filter.js';

@Module({
  imports: [],
  controllers: [AnalyticsController],
  providers: [
    { provide: DB_POOL, useFactory: createDbPool },
    PostgresAnalyticsAdapter,
    { provide: ANALYTICS_REPOSITORY, useExisting: PostgresAnalyticsAdapter },
    { provide: INBOX_TRANSACTION_EXECUTOR, useExisting: PostgresAnalyticsAdapter },
    {
      provide: ConsumeVisitEventUseCase,
      useFactory: (repo: AnalyticsRepository) => new ConsumeVisitEventUseCase(repo),
      inject: [ANALYTICS_REPOSITORY],
    },
    {
      provide: RecordClickUseCase,
      useFactory: (repo: AnalyticsRepository) => new RecordClickUseCase(repo),
      inject: [ANALYTICS_REPOSITORY],
    },
    {
      provide: SaveProfileMappingUseCase,
      useFactory: (repo: AnalyticsRepository) => new SaveProfileMappingUseCase(repo),
      inject: [ANALYTICS_REPOSITORY],
    },
    {
      provide: SyncAccountEntitlementsUseCase,
      useFactory: (repo: AnalyticsRepository) => new SyncAccountEntitlementsUseCase(repo),
      inject: [ANALYTICS_REPOSITORY],
    },
    {
      provide: ANALYTICS_INBOUND_HANDLERS,
      useFactory: (
        saveProfileMapping: SaveProfileMappingUseCase,
        recordClick: RecordClickUseCase,
        consumeVisit: ConsumeVisitEventUseCase,
        syncEntitlements: SyncAccountEntitlementsUseCase,
      ) => ({ saveProfileMapping, recordClick, consumeVisit, syncEntitlements }),
      inject: [
        SaveProfileMappingUseCase,
        RecordClickUseCase,
        ConsumeVisitEventUseCase,
        SyncAccountEntitlementsUseCase,
      ],
    },
    AmqpConsumerAdapter,
    AmqpVisitPublisherAdapter,
    { provide: VISIT_EVENT_PUBLISHER, useExisting: AmqpVisitPublisherAdapter },
    {
      provide: RecordVisitUseCase,
      useFactory: (publisher: VisitEventPublisher) => new RecordVisitUseCase(publisher),
      inject: [VISIT_EVENT_PUBLISHER],
    },
    {
      provide: GetDashboardUseCase,
      useFactory: (repo: AnalyticsRepository) => new GetDashboardUseCase(repo),
      inject: [ANALYTICS_REPOSITORY],
    },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
})
export class AppModule {}
