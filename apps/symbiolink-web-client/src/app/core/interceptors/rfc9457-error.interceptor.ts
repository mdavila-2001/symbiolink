import {
  HttpContextToken,
  HttpErrorResponse,
  type HttpEvent,
  type HttpHandlerFn,
  type HttpInterceptorFn,
  type HttpRequest,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError, type Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import { normalizeProblem } from '../models/problem-details.model';
import { AuthStateService } from '../services/auth-state.service';
import { withBearer } from './jwt-auth.interceptor';
import { apiPath, isAuthEntryPoint } from './public-routes';
import { expireSession } from './session-expiry';

const HTTP_UNAUTHORIZED = 401;

/** Marca la petición reenviada tras renovar el token: nunca se reintenta dos veces. */
export const REQUEST_RETRIED = new HttpContextToken<boolean>(() => false);

interface FailureContext {
  readonly auth: AuthStateService;
  readonly router: Router;
  readonly baseUrl: string;
}

function toError(error: unknown): Error {
  if (error instanceof HttpErrorResponse) {
    return normalizeProblem(error);
  }
  return error instanceof Error ? error : new Error(String(error));
}

function isExpiredSession(error: HttpErrorResponse, request: HttpRequest<unknown>, ctx: FailureContext): boolean {
  const path = apiPath(request.url, ctx.baseUrl);
  return error.status === HTTP_UNAUTHORIZED && path !== undefined && !isAuthEntryPoint(path);
}

function retryWithFreshToken(
  request: HttpRequest<unknown>,
  next: HttpHandlerFn,
  ctx: FailureContext,
): Observable<HttpEvent<unknown>> {
  const refreshed = from(ctx.auth.refreshSession());
  return refreshed.pipe(
    switchMap(() => {
      const retry = withBearer(request, ctx.auth.accessToken()).clone({
        context: request.context.set(REQUEST_RETRIED, true),
      });
      return next(retry);
    }),
    catchError((error: unknown) => {
      expireSession(ctx.auth, ctx.router);
      return throwError(() => toError(error));
    }),
  );
}

function recover(
  error: unknown,
  request: HttpRequest<unknown>,
  next: HttpHandlerFn,
  ctx: FailureContext,
): Observable<HttpEvent<unknown>> {
  if (!(error instanceof HttpErrorResponse) || !isExpiredSession(error, request, ctx)) {
    return throwError(() => toError(error));
  }
  if (ctx.auth.isAuthenticated() && !request.context.get(REQUEST_RETRIED)) {
    return retryWithFreshToken(request, next, ctx);
  }
  expireSession(ctx.auth, ctx.router);
  return throwError(() => toError(error));
}

/**
 * Convierte todo fallo HTTP en `Rfc9457ProblemError` (siempre un `Error`). Un 401 en una ruta protegida renueva
 * la sesión y reintenta una vez; si no se puede, cierra la sesión y manda a `/auth`.
 * La decisión visual (QUOTA_LOCKED_403 vs ERROR) es de la fachada, no del interceptor.
 */
export const rfc9457ErrorInterceptor: HttpInterceptorFn = (request, next) => {
  const ctx: FailureContext = {
    auth: inject(AuthStateService),
    router: inject(Router),
    baseUrl: inject(API_BASE_URL),
  };
  return next(request).pipe(catchError((error: unknown) => recover(error, request, next, ctx)));
};
