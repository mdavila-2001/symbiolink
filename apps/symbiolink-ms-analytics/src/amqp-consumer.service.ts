import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import * as amqp from 'amqplib';
import type pg from 'pg';
import { DB_POOL } from './database.provider.js';
import { AnalyticsService } from './analytics.service.js';

@Injectable()
export class AmqpConsumerService implements OnModuleInit {
  constructor(
    @Inject(DB_POOL) private readonly pool: pg.Pool,
    private readonly analyticsService: AnalyticsService,
  ) {}

  async onModuleInit(): Promise<void> {
    const url = process.env['RABBITMQ_URL'];
    if (!url) return;

    try {
      const conn = await amqp.connect(url);
      const ch = await conn.createChannel();

      const profileMappingQueue =
        process.env['RABBITMQ_QUEUE_PROFILE_MAPPING'] || 'analytics.profile-mapping.queue';
      const clicksQueue =
        process.env['RABBITMQ_QUEUE_CLICKS'] || 'analytics.clicks.queue';

      await ch.assertQueue(profileMappingQueue, { durable: true });
      await ch.assertQueue(clicksQueue, { durable: true });

      await ch.consume(profileMappingQueue, async (msg) => {
        if (!msg) return;
        try {
          const content = JSON.parse(msg.content.toString());
          if (content.profileId && content.accountId && content.username) {
            await this.analyticsService.saveMapping(
              content.profileId,
              content.accountId,
              content.username,
            );
          }
          ch.ack(msg);
        } catch {
          ch.nack(msg, false, false);
        }
      });

      await ch.consume(clicksQueue, async (msg) => {
        if (!msg) return;
        try {
          const content = JSON.parse(msg.content.toString());
          if (content.linkId && content.profileId) {
            await this.analyticsService.recordClick(
              content.linkId,
              content.profileId,
              content.referrer,
            );
          }
          ch.ack(msg);
        } catch {
          ch.nack(msg, false, false);
        }
      });
    } catch {
      // Graceful fallback if RabbitMQ is not available immediately
    }
  }
}
