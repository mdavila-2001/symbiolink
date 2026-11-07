import type { Routes } from '@angular/router';
import type { ServerRoute } from '@angular/ssr';

/** Producción: ninguna ruta de desarrollo. `environment.development.ts` la reemplaza vía fileReplacements. */
/** Producción: el web client se sirve detrás del mismo origen que el gateway (proxy inverso). */
export const apiBaseUrl = '/api/v1';

export const devOnlyRoutes: Routes = [];
export const devOnlyServerRoutes: ServerRoute[] = [];
