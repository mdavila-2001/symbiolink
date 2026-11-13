import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AnalyticsController } from './analytics.controller.js';
import { AnalyticsService } from './analytics.service.js';
import { DB_POOL, createDbPool } from './database.provider.js';
import { AmqpConsumerService } from './amqp-consumer.service.js';
import { ProblemDetailsFilter } from './common/problem-details.filter.js';

@Module({
  imports: [],
  controllers: [AnalyticsController],
  providers: [
    {
      provide: DB_POOL,
      useFactory: createDbPool,
    },
    AnalyticsService,
    AmqpConsumerService,
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
  exports: [AnalyticsService],
})
export class AppModule {}
