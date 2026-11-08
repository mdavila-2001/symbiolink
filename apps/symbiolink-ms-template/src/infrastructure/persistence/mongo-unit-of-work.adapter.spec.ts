import type { ClientSession, Connection } from 'mongoose';
import { TemplatePersistenceException } from '../../domain/exceptions/template-domain.exception.js';
import { MongoUnitOfWorkAdapter } from './mongo-unit-of-work.adapter.js';
import type {
  OutboxModelLike,
  TemplateModelLike,
} from './template-mongo.schema.js';

function createSessionMock() {
  return {
    startTransaction: vi.fn(),
    commitTransaction: vi.fn().mockResolvedValue(undefined),
    abortTransaction: vi.fn().mockResolvedValue(undefined),
    endSession: vi.fn().mockResolvedValue(undefined),
  } as unknown as ClientSession & {
    startTransaction: ReturnType<typeof vi.fn>;
    commitTransaction: ReturnType<typeof vi.fn>;
    abortTransaction: ReturnType<typeof vi.fn>;
    endSession: ReturnType<typeof vi.fn>;
  };
}

describe('MongoUnitOfWorkAdapter', () => {
  const templateModel = {} as TemplateModelLike;
  const outboxModel = {} as OutboxModelLike;

  it('starts transaction, commits on success, and ALWAYS calls session.endSession() in finally', async () => {
    const session = createSessionMock();
    const connection = {
      startSession: vi.fn().mockResolvedValue(session),
    } as unknown as Connection;

    const uow = new MongoUnitOfWorkAdapter(
      connection,
      templateModel,
      outboxModel,
    );
    const result = await uow.executeInTransaction(async () => 'committed-ok');

    expect(result).toBe('committed-ok');
    expect(session.startTransaction).toHaveBeenCalledTimes(1);
    expect(session.commitTransaction).toHaveBeenCalledTimes(1);
    expect(session.abortTransaction).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('aborts transaction on error, rethrows domain exceptions, and ALWAYS calls session.endSession() in finally', async () => {
    const session = createSessionMock();
    const connection = {
      startSession: vi.fn().mockResolvedValue(session),
    } as unknown as Connection;

    const uow = new MongoUnitOfWorkAdapter(
      connection,
      templateModel,
      outboxModel,
    );

    await expect(
      uow.executeInTransaction(async () => {
        throw new Error('Write conflict in Mongo');
      }),
    ).rejects.toThrow(TemplatePersistenceException);

    expect(session.abortTransaction).toHaveBeenCalledTimes(1);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });
});
