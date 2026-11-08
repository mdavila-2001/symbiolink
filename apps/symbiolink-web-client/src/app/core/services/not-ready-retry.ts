import { DEFAULT_RETRY_AFTER_SECONDS } from '../models/retry-after';
import { isRfc9457ProblemError } from '../models/problem-details.model';

/** Carrera tras el registro: ms-plan / ms-profile aún no procesaron `identity.user.registered` (409 + Retry-After). */
export const NOT_READY_CODES: readonly string[] = ['ERR_ENTITLEMENTS_NOT_READY_409', 'ERR_SUBSCRIPTION_NOT_READY_409'];
export const MAX_NOT_READY_ATTEMPTS = 3;
const MILLIS_PER_SECOND = 1000;

export type Wait = (milliseconds: number) => Promise<void>;

export const sleep: Wait = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function waitTimeOf(error: unknown): number | undefined {
  if (!isRfc9457ProblemError(error) || !NOT_READY_CODES.includes(error.problem.code)) {
    return undefined;
  }
  return (error.retryAfterSeconds ?? DEFAULT_RETRY_AFTER_SECONDS) * MILLIS_PER_SECOND;
}

/** Reintenta (hasta 3 intentos) solo mientras el servidor responda "aún no listo"; cualquier otro error sale tal cual. */
export async function retryWhileNotReady<T>(action: () => Promise<T>, wait: Wait = sleep): Promise<T> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await action();
    } catch (error) {
      const delay = waitTimeOf(error);
      if (delay === undefined || attempt >= MAX_NOT_READY_ATTEMPTS) {
        throw error;
      }
      await wait(delay);
    }
  }
}
