import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthenticatedSession } from '../models/auth-session.model';
import { SESSION_STORAGE_KEY, SessionStorageService } from './session-storage.service';

const SESSION: AuthenticatedSession = {
  status: 'AUTHENTICATED',
  accountId: 'acc-1',
  email: 'a@b.io',
  role: 'ROLE_USER',
  accessToken: 'access',
  refreshToken: 'refresh',
  expiresAtEpochMs: 1_800_000_000_000,
};

function serviceOn(platform: 'browser' | 'server'): SessionStorageService {
  TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: platform }] });
  return TestBed.inject(SessionStorageService);
}

describe('SessionStorageService (browser)', () => {
  beforeEach(() => sessionStorage.clear());

  it('Given a session, When written and read, Then it round-trips', () => {
    const service = serviceOn('browser');

    service.write(SESSION);

    expect(service.read()).toEqual(SESSION);
  });

  it('Given a stored session, When cleared, Then nothing is read back', () => {
    const service = serviceOn('browser');
    service.write(SESSION);

    service.clear();

    expect(service.read()).toBeUndefined();
    expect(sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it.each(['not json', '{"accountId":1}', '{"accountId":"a","email":"e","accessToken":"t","refreshToken":"r","expiresAtEpochMs":1,"role":"ROLE_ROOT"}'])(
    'Given corrupted storage %j, When read, Then it is ignored',
    (raw) => {
      sessionStorage.setItem(SESSION_STORAGE_KEY, raw);

      expect(serviceOn('browser').read()).toBeUndefined();
    },
  );
});

describe('SessionStorageService (server render)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('Given the server platform, When used, Then sessionStorage is never touched', () => {
    const get = vi.spyOn(Storage.prototype, 'getItem');
    const set = vi.spyOn(Storage.prototype, 'setItem');
    const remove = vi.spyOn(Storage.prototype, 'removeItem');
    const service = serviceOn('server');

    service.write(SESSION);
    const read = service.read();
    service.clear();

    expect(read).toBeUndefined();
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
  });
});

describe('SessionStorageService (blocked storage)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('Given storage that throws, When writing, Then the session simply is not persisted', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });

    expect(() => serviceOn('browser').write(SESSION)).not.toThrow();
  });
});
