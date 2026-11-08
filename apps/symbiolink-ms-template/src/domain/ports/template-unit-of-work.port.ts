import type { OutboxRepository } from './outbox-repository.port.js';
import type { TemplateRepository } from './template-repository.port.js';

export const TEMPLATE_UNIT_OF_WORK = Symbol('TEMPLATE_UNIT_OF_WORK');

export interface TransactionalRepositories {
  readonly templates: TemplateRepository;
  readonly outbox: OutboxRepository;
}

export interface TemplateUnitOfWork {
  executeInTransaction<T>(
    work: (repos: TransactionalRepositories) => Promise<T>,
  ): Promise<T>;
}
