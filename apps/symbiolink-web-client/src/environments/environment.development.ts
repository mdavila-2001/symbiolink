import type { Routes } from '@angular/router';
import type { ServerRoute } from '@angular/ssr';

/** Desarrollo: el gateway corre en :3000 (su CORS admite http://localhost:4200). */
export const apiBaseUrl = 'http://localhost:3000/api/v1';

export const devOnlyRoutes: Routes = [];
export const devOnlyServerRoutes: ServerRoute[] = [];
