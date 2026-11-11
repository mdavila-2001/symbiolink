import { Module } from '@nestjs/common';
import { AnalyticsController } from './analytics.controller.js';
import { AnalyticsService } from './analytics.service.js';
import { DB_POOL, createDbPool } from './database.provider.js';
import { AmqpConsumerService } from './amqp-consumer.service.js';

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
  ],
  exports: [AnalyticsService],
})
export class AppModule {}
