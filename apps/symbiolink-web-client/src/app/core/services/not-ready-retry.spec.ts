import { describe, expect, it, vi } from 'vitest';
import { localProblem, Rfc9457ProblemError } from '../models/problem-details.model';
import { MAX_NOT_READY_ATTEMPTS, retryWhileNotReady } from './not-ready-retry';

function notReady(code: string, retryAfter?: number): Rfc9457ProblemError {
  const base = localProblem(409, code, 'not ready');
  return new Rfc9457ProblemError(base.problem, retryAfter, 'service');
}

describe('retryWhileNotReady', () => {
  it('Given a successful action, When run, Then it is called once and never waits', async () => {
    const wait = vi.fn();
    const action = vi.fn().mockResolvedValue('ok');

    await expect(retryWhileNotReady(action, wait)).resolves.toBe('ok');
    expect(action).toHaveBeenCalledTimes(1);
    expect(wait).not.toHaveBeenCalled();
  });

  it('Given two not-ready answers, When run, Then it waits Retry-After (default 5 s) and succeeds on the third try', async () => {
    const wait = vi.fn().mockResolvedValue(undefined);
    const action = vi
      .fn()
      .mockRejectedValueOnce(notReady('ERR_ENTITLEMENTS_NOT_READY_409', 2))
      .mockRejectedValueOnce(notReady('ERR_SUBSCRIPTION_NOT_READY_409'))
      .mockResolvedValue('ready');

    await expect(retryWhileNotReady(action, wait)).resolves.toBe('ready');
    expect(wait.mock.calls).toEqual([[2000], [5000]]);
  });

  it('Given a permanent not-ready, When run, Then it gives up after the maximum attempts with the last error', async () => {
    const wait = vi.fn().mockResolvedValue(undefined);
    const error = notReady('ERR_ENTITLEMENTS_NOT_READY_409');
    const action = vi.fn().mockRejectedValue(error);

    await expect(retryWhileNotReady(action, wait)).rejects.toBe(error);
    expect(action).toHaveBeenCalledTimes(MAX_NOT_READY_ATTEMPTS);
  });

  it.each([
    notReady('ERR_USERNAME_TAKEN_409'),
    new Error('boom'),
  ])('Given the unrelated error %s, When run, Then it is not retried', async (error) => {
    const action = vi.fn().mockRejectedValue(error);

    await expect(retryWhileNotReady(action, vi.fn())).rejects.toBe(error);
    expect(action).toHaveBeenCalledTimes(1);
  });
});
