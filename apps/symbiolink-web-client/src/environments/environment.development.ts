import type { Routes } from '@angular/router';
import { RenderMode, type ServerRoute } from '@angular/ssr';

/** Desarrollo: el gateway corre en :3000 (su CORS admite http://localhost:4200). */
export const apiBaseUrl = 'http://localhost:3000/api/v1';

/** Desarrollo: galería de átomos en /dev/ui. Nunca llega al build de producción. */
export const devOnlyRoutes: Routes = [
  {
    path: 'dev/ui',
    loadComponent: () =>
      import('../app/dev/ui-showcase/pages/ui-showcase-page/ui-showcase-page.component').then(
        (m) => m.UiShowcasePageComponent,
      ),
  },
];

export const devOnlyServerRoutes: ServerRoute[] = [
  { path: 'dev/ui', renderMode: RenderMode.Client },
];
