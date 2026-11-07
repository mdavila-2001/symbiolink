import type { HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import { AuthStateService } from '../services/auth-state.service';
import { apiPath, isPublicApiRequest } from './public-routes';
import { expireSession } from './session-expiry';

export function withBearer(request: HttpRequest<unknown>, token: string | undefined): HttpRequest<unknown> {
  return token === undefined ? request : request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

/**
 * Adjunta el Bearer solo a rutas privadas del gateway. Si al token le quedan menos de 30 s lo renueva antes
 * de enviar (una sola renovación compartida entre peticiones simultáneas).
 */
export const jwtAuthInterceptor: HttpInterceptorFn = (request, next) => {
  const auth = inject(AuthStateService);
  const router = inject(Router);
  const path = apiPath(request.url, inject(API_BASE_URL));
  if (path === undefined || isPublicApiRequest(request.method, path) || !auth.isAuthenticated()) {
    return next(request);
  }
  if (!auth.needsRefreshSoon()) {
    return next(withBearer(request, auth.accessToken()));
  }
  const refreshed = from(auth.refreshSession()).pipe(
    catchError((error: unknown) => {
      expireSession(auth, router);
      return throwError(() => error);
    }),
  );
  return refreshed.pipe(switchMap(() => next(withBearer(request, auth.accessToken()))));
};
