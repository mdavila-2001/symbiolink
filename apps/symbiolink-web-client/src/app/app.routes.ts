import { Routes } from '@angular/router';
import { devOnlyRoutes } from '../environments/environment';
import { DEFAULT_PUBLIC_USERNAME } from './core/models/public-site.model';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: DEFAULT_PUBLIC_USERNAME,
  },
  {
    path: 'auth',
    loadComponent: () =>
      import('./features/auth/containers/auth-page-container/auth-page-container.component').then(
        (m) => m.AuthPageContainerComponent,
      ),
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/containers/dashboard-home-container/dashboard-home-container.component').then(
        (m) => m.DashboardHomeContainerComponent,
      ),
  },
  ...devOnlyRoutes,
  {
    path: ':username',
    loadComponent: () =>
      import('./features/public-profile/containers/public-profile-page-container/public-profile-page-container.component').then(
        (m) => m.PublicProfilePageContainerComponent,
      ),
  },
];
