import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  ANONYMOUS_SESSION,
  expiresAtEpochMs,
  parseJwtPayload,
  type AccountRole,
  type AuthenticatedSession,
  type AuthSessionState,
  type AuthTokenPair,
  type RegisteredAccountDto,
} from '../models/auth-session.model';
import type { LoginCredentialsCommand } from '../models/bio-link.model';
import { isRfc9457ProblemError, localProblem } from '../models/problem-details.model';
import { AuthApiClient } from './auth-api.client';
import { SessionStorageService } from './session-storage.service';

/** Se renueva el access token cuando le quedan menos de 30 s. */
export const REFRESH_MARGIN_MS = 30_000;
const HTTP_UNAUTHORIZED = 401;
const UNREADABLE_TOKEN_CODE = 'ERR_UNREADABLE_TOKEN_401';

/**
 * Estado de sesión con Signals. El access token vive en memoria y se espeja en `sessionStorage` (solo navegador).
 * Un único refresh en vuelo: reutilizar un refresh token ya canjeado revoca toda la cadena en ms-identity.
 */
@Injectable({ providedIn: 'root' })
export class AuthStateService {
  private readonly api = inject(AuthApiClient);
  private readonly storage = inject(SessionStorageService);
  private readonly state = signal<AuthSessionState>(this.storage.read() ?? ANONYMOUS_SESSION);
  private inFlightRefresh: Promise<void> | undefined;

  readonly session = this.state.asReadonly();
  readonly isAuthenticated = computed<boolean>(() => this.state().status !== 'ANONYMOUS');
  readonly accessToken = computed<string | undefined>(() => this.authenticated()?.accessToken);
  readonly refreshToken = computed<string | undefined>(() => this.authenticated()?.refreshToken);
  readonly accountId = computed<string | undefined>(() => this.authenticated()?.accountId);
  readonly email = computed<string | undefined>(() => this.authenticated()?.email);
  readonly userRole = computed<AccountRole | undefined>(() => this.authenticated()?.role);

  isTokenExpired(nowEpochMs: number = Date.now()): boolean {
    const session = this.authenticated();
    return session === undefined || session.expiresAtEpochMs <= nowEpochMs;
  }

  needsRefreshSoon(nowEpochMs: number = Date.now()): boolean {
    const session = this.authenticated();
    return session !== undefined && session.expiresAtEpochMs - nowEpochMs <= REFRESH_MARGIN_MS;
  }

  establishSession(tokens: AuthTokenPair, email: string): void {
    const claims = parseJwtPayload(tokens.accessToken);
    if (claims === undefined) {
      throw localProblem(HTTP_UNAUTHORIZED, UNREADABLE_TOKEN_CODE, 'El servidor devolvió un token de acceso ilegible.');
    }
    const session: AuthenticatedSession = {
      status: 'AUTHENTICATED',
      accountId: claims.sub,
      email,
      role: claims.role,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      expiresAtEpochMs: expiresAtEpochMs(claims),
    };
    this.state.set(session);
    this.storage.write(session);
  }

  clearSession(): void {
    this.state.set(ANONYMOUS_SESSION);
    this.storage.clear();
  }

  register(credentials: LoginCredentialsCommand): Promise<RegisteredAccountDto> {
    return firstValueFrom(this.api.register(credentials));
  }

  async login(credentials: LoginCredentialsCommand): Promise<void> {
    const tokens = await firstValueFrom(this.api.login(credentials));
    this.establishSession(tokens, credentials.email);
  }

  refreshSession(): Promise<void> {
    this.inFlightRefresh ??= this.renew().finally(() => {
      this.inFlightRefresh = undefined;
    });
    return this.inFlightRefresh;
  }

  /** El servidor revoca la sesión aunque falle la red o el almacén de sesiones: localmente se cierra siempre. */
  async logout(): Promise<void> {
    try {
      await firstValueFrom(this.api.logout());
    } catch (error) {
      if (!isRfc9457ProblemError(error)) {
        throw error;
      }
    } finally {
      this.clearSession();
    }
  }

  private authenticated(): AuthenticatedSession | undefined {
    const current = this.state();
    return current.status === 'ANONYMOUS' ? undefined : current;
  }

  private async renew(): Promise<void> {
    const current = this.authenticated();
    if (current === undefined) {
      throw localProblem(HTTP_UNAUTHORIZED, 'ERR_NO_SESSION_401', 'No hay una sesión que renovar.');
    }
    this.state.set({ ...current, status: 'REFRESHING' });
    try {
      this.establishSession(await firstValueFrom(this.api.refresh(current.refreshToken)), current.email);
    } catch (error) {
      this.clearSession();
      throw error;
    }
  }
}
