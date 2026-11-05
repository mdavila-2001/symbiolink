import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'valeria.arch',
  },
  {
    path: 'auth',
    loadComponent: () =>
      import('./features/auth/containers/auth-page-container.component').then(
        (m) => m.AuthPageContainerComponent,
      ),
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/containers/dashboard-home-container.component').then(
        (m) => m.DashboardHomeContainerComponent,
      ),
  },
  {
    path: ':username',
    loadComponent: () =>
      import('./features/public-profile/containers/public-profile-page-container.component').then(
        (m) => m.PublicProfilePageContainerComponent,
      ),
  },
];
