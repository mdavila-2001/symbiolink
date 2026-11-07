import type { Router } from '@angular/router';
import type { AuthStateService } from '../services/auth-state.service';

const AUTH_PAGE = '/auth';

/** Cierra la sesión local y lleva al usuario a `/auth`, recordando dónde estaba para volver tras iniciar sesión. */
export function expireSession(auth: AuthStateService, router: Router): void {
  auth.clearSession();
  const current = router.url;
  const target = current.startsWith(AUTH_PAGE) || current === '/' ? AUTH_PAGE : `${AUTH_PAGE}?returnUrl=${encodeURIComponent(current)}`;
  void router.navigateByUrl(target);
}
