import { Routes } from '@angular/router';
import { devOnlyRoutes } from '../environments/environment';
import { adminRoleGuard } from './core/guards/admin-role.guard';
import { authSessionGuard, guestOnlyGuard } from './core/guards/auth-session.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'auth',
  },
  {
    path: 'auth',
    canActivate: [guestOnlyGuard],
    loadComponent: () =>
      import('./features/auth/containers/auth-page-container/auth-page-container.component').then(
        (m) => m.AuthPageContainerComponent,
      ),
  },
  {
    path: 'admin',
    canActivate: [adminRoleGuard],
    loadComponent: () =>
      import('./features/admin/containers/admin-dashboard-container/admin-dashboard-container.component').then(
        (m) => m.AdminDashboardContainerComponent,
      ),
  },
  {
    path: 'dashboard',
    canActivate: [authSessionGuard],
    loadComponent: () =>
      import('./features/dashboard/containers/dashboard-home-container/dashboard-home-container.component').then(
        (m) => m.DashboardHomeContainerComponent,
      ),
  },
  {
    path: 'dashboard/links',
    canActivate: [authSessionGuard],
    loadComponent: () =>
      import('./features/dashboard/containers/dashboard-home-container/dashboard-home-container.component').then(
        (m) => m.DashboardHomeContainerComponent,
      ),
  },
  {
    path: 'dashboard/stats',
    canActivate: [authSessionGuard],
    loadComponent: () =>
      import('./features/analytics/containers/analytics-stats-container/analytics-stats-container.component').then(
        (m) => m.AnalyticsStatsContainerComponent,
      ),
  },
  {
    path: 'dashboard/analytics',
    pathMatch: 'full',
    redirectTo: 'dashboard/stats',
  },
  {
    path: 'dashboard/payments/mock-checkout',
    canActivate: [authSessionGuard],
    loadComponent: () =>
      import('./features/payments/containers/mock-checkout-page-container/mock-checkout-page-container.component').then(
        (m) => m.MockCheckoutPageContainerComponent,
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
