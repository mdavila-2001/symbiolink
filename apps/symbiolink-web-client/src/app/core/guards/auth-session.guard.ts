import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthStateService } from '../services/auth-state.service';

const AUTH_ROUTE = '/auth';
const DASHBOARD_ROUTE = '/dashboard';

/** Zona B (CSR): `/dashboard` exige sesión; si no, `/auth?returnUrl=…` para volver tras iniciar sesión. */
export const authSessionGuard: CanActivateFn = (_route, state) => {
  const router = inject(Router);
  return inject(AuthStateService).isAuthenticated()
    ? true
    : router.createUrlTree([AUTH_ROUTE], { queryParams: { returnUrl: state.url } });
};

/** `/auth` solo para visitantes: quien ya tiene sesión va directo al dashboard. */
export const guestOnlyGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthStateService).isAuthenticated() ? router.createUrlTree([DASHBOARD_ROUTE]) : true;
};
