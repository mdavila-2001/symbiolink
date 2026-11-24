import { isPlatformBrowser } from '@angular/common';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { ACCOUNT_ROLES, type AuthenticatedSession } from '../models/auth-session.model';

export const SESSION_STORAGE_KEY = 'symbiolink.session';

function isStoredSession(value: unknown): value is AuthenticatedSession {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    ['accountId', 'email', 'accessToken', 'refreshToken'].every((key) => typeof candidate[key] === 'string') &&
    typeof candidate['expiresAtEpochMs'] === 'number' &&
    ACCOUNT_ROLES.some((role) => role === candidate['role'])
  );
}

/**
 * Espejo de la sesión en `sessionStorage` (sobrevive a un F5, muere con la pestaña).
 * Solo en navegador: el render de servidor jamás toca `window` ni el almacenamiento.
 */
@Injectable({ providedIn: 'root' })
export class SessionStorageService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  read(): AuthenticatedSession | undefined {
    if (!this.isBrowser) {
      return undefined;
    }
    try {
      const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
      const parsed: unknown = raw === null ? undefined : JSON.parse(raw);
      return isStoredSession(parsed) ? { ...parsed, status: 'AUTHENTICATED' } : undefined;
    } catch {
      return undefined;
    }
  }

  write(session: AuthenticatedSession): void {
    if (this.isBrowser) {
      this.tryStorage(() => sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session)));
    }
  }

  clear(): void {
    if (this.isBrowser) {
      this.tryStorage(() => sessionStorage.removeItem(SESSION_STORAGE_KEY));
    }
  }

  /** Almacenamiento bloqueado (modo privado, cuota): la sesión sigue viva en memoria. */
  private tryStorage(action: () => void): void {
    try {
      action();
    } catch {
      return;
    }
  }
}
