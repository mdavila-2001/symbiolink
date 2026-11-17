import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthStateService } from '../services/auth-state.service';

const AUTH_ROUTE = '/auth';
const DASHBOARD_ROUTE = '/dashboard';
const REQUIRED_ADMIN_ROLE = 'ROLE_ADMIN';

/**
 * Zona B (CSR): `/admin` exige sesión activa y rol `ROLE_ADMIN`.
 * - Si es visitante anónimo: redirige a `/auth?returnUrl=…`.
 * - Si es usuario autenticado sin permisos de admin: redirige a `/dashboard`.
 * - Si es administrador autenticado: permite el acceso.
 */
export const adminRoleGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthStateService);
  const router = inject(Router);

  if (!auth.isAuthenticated()) {
    return router.createUrlTree([AUTH_ROUTE], { queryParams: { returnUrl: state.url } });
  }

  if (auth.userRole() !== REQUIRED_ADMIN_ROLE) {
    return router.createUrlTree([DASHBOARD_ROUTE]);
  }

  return true;
};
