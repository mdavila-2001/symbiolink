import type { Routes } from '@angular/router';
import { RenderMode, type ServerRoute } from '@angular/ssr';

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
