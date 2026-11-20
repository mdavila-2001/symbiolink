import { Inject, Injectable, Optional } from '@nestjs/common';
import type { ClientSession } from 'mongoose';
import {
  InvalidTemplateDataException,
  TemplateAlreadyExistsException,
  TemplateDomainException,
  TemplatePersistenceException,
} from '../../domain/exceptions/template-domain.exception.js';
import type { Template } from '../../domain/models/template.model.js';
import type {
  TemplateAdminFilter,
  TemplateCatalogFilter,
  TemplateRepository,
} from '../../domain/ports/template-repository.port.js';
import { TemplatePersistenceMapper } from './template-persistence.mapper.js';
import {
  MONGO_TEMPLATE_MODEL,
  type SessionQueryOptions,
  type TemplateModelLike,
} from './template-mongo.schema.js';

const MONGO_DUPLICATE_KEY_CODE = 11000;
const MONGO_SCHEMA_VALIDATION_CODE = 121;

@Injectable()
export class MongoTemplateRepositoryAdapter implements TemplateRepository {
  public constructor(
    @Inject(MONGO_TEMPLATE_MODEL)
    private readonly model: TemplateModelLike,
    @Optional()
    private readonly session?: ClientSession,
  ) {}

  public async findActiveCatalog(
    filter: TemplateCatalogFilter,
  ): Promise<readonly Template[]> {
    const query = this.buildFilterQuery({ ...filter, active: true });
    const docs = await this.model
      .find(query, undefined, this.sessionOptions())
      .lean()
      .sort({ _id: 1 })
      .exec();
    return docs.map((doc) => TemplatePersistenceMapper.toDomain(doc));
  }

  public async findAllForAdmin(
    filter: TemplateAdminFilter = {},
  ): Promise<readonly Template[]> {
    const query = this.buildFilterQuery(filter);
    const docs = await this.model
      .find(query, undefined, this.sessionOptions())
      .lean()
      .sort({ active: -1, _id: 1 })
      .exec();
    return docs.map((doc) => TemplatePersistenceMapper.toDomain(doc));
  }

  private buildFilterQuery(filter: TemplateAdminFilter): Record<string, unknown> {
    const query: Record<string, unknown> = {};
    if (filter.active !== undefined) {
      query.active = filter.active;
    }
    if (filter.category !== undefined) {
      query.category = filter.category;
    }
    if (filter.isPremium !== undefined) {
      query.isPremium = filter.isPremium;
    }
    return query;
  }

  public async findActiveById(id: string): Promise<Template | undefined> {
    const doc = await this.model
      .findOne({ _id: id, active: true }, undefined, this.sessionOptions())
      .lean()
      .exec();
    return doc ? TemplatePersistenceMapper.toDomain(doc) : undefined;
  }

  public async findById(id: string): Promise<Template | undefined> {
    const doc = await this.model
      .findOne({ _id: id }, undefined, this.sessionOptions())
      .lean()
      .exec();
    return doc ? TemplatePersistenceMapper.toDomain(doc) : undefined;
  }

  public async create(template: Template): Promise<void> {
    const doc = TemplatePersistenceMapper.toDocument(template);
    try {
      await this.model.create([doc], this.sessionOptions());
    } catch (error: unknown) {
      throw this.mapMongoWriteError(error, doc._id);
    }
  }

  public async save(template: Template): Promise<void> {
    const doc = TemplatePersistenceMapper.toDocument(template);
    try {
      await this.model
        .updateOne({ _id: doc._id }, { $set: doc }, this.sessionOptions())
        .exec();
    } catch (error: unknown) {
      throw this.mapMongoWriteError(error, doc._id);
    }
  }

  private sessionOptions(): SessionQueryOptions {
    return this.session ? { session: this.session } : {};
  }

  private mapMongoWriteError(error: unknown, templateId: string): Error {
    if (error instanceof TemplateDomainException) {
      return error;
    }
    const code = this.extractMongoErrorCode(error);
    if (code === MONGO_DUPLICATE_KEY_CODE) {
      return new TemplateAlreadyExistsException(templateId);
    }
    if (code === MONGO_SCHEMA_VALIDATION_CODE) {
      const msg =
        error instanceof Error
          ? error.message
          : 'Document failed MongoDB $jsonSchema validation.';
      return new InvalidTemplateDataException(msg);
    }
    const reason =
      error instanceof Error ? error.message : 'MongoDB write failed.';
    return new TemplatePersistenceException(reason);
  }

  private extractMongoErrorCode(error: unknown): number | undefined {
    if (typeof error === 'object' && error !== null && 'code' in error) {
      const rawCode = (error as { readonly code?: unknown }).code;
      return typeof rawCode === 'number' ? rawCode : undefined;
    }
    return undefined;
  }
}
