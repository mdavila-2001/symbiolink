import { InjectionToken } from '@angular/core';

/** Raíz de la API del gateway (con `/api/v1`); `app.config.ts` la fija desde `environment`. */
export const DEFAULT_API_BASE_URL = '/api/v1';

export const API_BASE_URL = new InjectionToken<string>('API_BASE_URL', {
  providedIn: 'root',
  factory: () => DEFAULT_API_BASE_URL,
});
