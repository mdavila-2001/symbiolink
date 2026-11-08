import { Inject, Injectable, Optional } from '@nestjs/common';
import type { ClientSession } from 'mongoose';
import type { OutboxEvent } from '../../domain/models/outbox-event.model.js';
import type { OutboxRepository } from '../../domain/ports/outbox-repository.port.js';
import { TemplatePersistenceMapper } from './template-persistence.mapper.js';
import {
  MONGO_OUTBOX_MODEL,
  type OutboxModelLike,
  type SessionQueryOptions,
} from './template-mongo.schema.js';

@Injectable()
export class MongoOutboxRepositoryAdapter implements OutboxRepository {
  public constructor(
    @Inject(MONGO_OUTBOX_MODEL)
    private readonly model: OutboxModelLike,
    @Optional()
    private readonly session?: ClientSession,
  ) {}

  public async save(event: OutboxEvent): Promise<void> {
    const doc = TemplatePersistenceMapper.toOutboxDocument(event);
    await this.model
      .updateOne(
        { eventId: doc.eventId },
        { $setOnInsert: doc },
        { ...this.sessionOptions(), upsert: true },
      )
      .exec();
  }

  public async findPending(limit: number): Promise<readonly OutboxEvent[]> {
    const docs = await this.model
      .find({ publishedAt: null }, undefined, this.sessionOptions())
      .sort({ createdAt: 1 })
      .limit(limit)
      .lean()
      .exec();
    return docs.map((doc) => TemplatePersistenceMapper.toOutboxDomain(doc));
  }

  public async markPublished(
    eventId: string,
    publishedAt: Date,
  ): Promise<void> {
    await this.model
      .updateOne(
        { eventId },
        { $set: { publishedAt } },
        this.sessionOptions(),
      )
      .exec();
  }

  private sessionOptions(): SessionQueryOptions {
    return this.session ? { session: this.session } : {};
  }
}
