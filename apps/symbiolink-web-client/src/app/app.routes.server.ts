import { RenderMode, ServerRoute } from '@angular/ssr';
import { devOnlyServerRoutes } from '../environments/environment';

export const serverRoutes: ServerRoute[] = [
  {
    path: 'auth',
    renderMode: RenderMode.Client,
  },
  {
    path: 'admin',
    renderMode: RenderMode.Client,
  },
  {
    path: 'dashboard',
    renderMode: RenderMode.Client,
  },
  {
    path: 'dashboard/links',
    renderMode: RenderMode.Client,
  },
  {
    path: 'dashboard/stats',
    renderMode: RenderMode.Client,
  },
  {
    path: 'dashboard/payments/mock-checkout',
    renderMode: RenderMode.Client,
  },
  ...devOnlyServerRoutes,
  {
    path: ':username',
    renderMode: RenderMode.Server,
  },
  {
    path: '**',
    renderMode: RenderMode.Server,
  },
];
