import { Inject, Injectable } from '@nestjs/common';
import type { ClientSession, Connection } from 'mongoose';
import {
  TemplateDomainException,
  TemplatePersistenceException,
} from '../../domain/exceptions/template-domain.exception.js';
import type {
  TemplateUnitOfWork,
  TransactionalRepositories,
} from '../../domain/ports/template-unit-of-work.port.js';
import { MongoOutboxRepositoryAdapter } from './mongo-outbox-repository.adapter.js';
import { MongoTemplateRepositoryAdapter } from './mongo-template-repository.adapter.js';
import {
  MONGO_CONNECTION,
  MONGO_OUTBOX_MODEL,
  MONGO_TEMPLATE_MODEL,
  type OutboxModelLike,
  type TemplateModelLike,
} from './template-mongo.schema.js';

@Injectable()
export class MongoUnitOfWorkAdapter implements TemplateUnitOfWork {
  public constructor(
    @Inject(MONGO_CONNECTION)
    private readonly connection: Connection,
    @Inject(MONGO_TEMPLATE_MODEL)
    private readonly templateModel: TemplateModelLike,
    @Inject(MONGO_OUTBOX_MODEL)
    private readonly outboxModel: OutboxModelLike,
  ) {}

  public async executeInTransaction<T>(
    work: (repos: TransactionalRepositories) => Promise<T>,
  ): Promise<T> {
    const session = await this.connection.startSession();
    try {
      session.startTransaction();
      const result = await work(this.buildScopedRepos(session));
      await session.commitTransaction();
      return result;
    } catch (error: unknown) {
      await session.abortTransaction();
      throw this.mapTransactionError(error);
    } finally {
      await session.endSession();
    }
  }

  private buildScopedRepos(session: ClientSession): TransactionalRepositories {
    return {
      templates: new MongoTemplateRepositoryAdapter(
        this.templateModel,
        session,
      ),
      outbox: new MongoOutboxRepositoryAdapter(this.outboxModel, session),
    };
  }

  private mapTransactionError(error: unknown): Error {
    if (error instanceof TemplateDomainException) {
      return error;
    }
    const reason =
      error instanceof Error ? error.message : 'MongoDB transaction aborted.';
    return new TemplatePersistenceException(reason);
  }
}
