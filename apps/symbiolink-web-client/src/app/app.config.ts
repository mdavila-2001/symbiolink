import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter } from '@angular/router';
import { apiBaseUrl } from '../environments/environment';
import { routes } from './app.routes';
import { API_BASE_URL } from './core/config/api-config.token';
import { jwtAuthInterceptor } from './core/interceptors/jwt-auth.interceptor';
import { rfc9457ErrorInterceptor } from './core/interceptors/rfc9457-error.interceptor';
import { provideClientHydration } from '@angular/platform-browser';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideClientHydration(),
    provideHttpClient(withFetch(), withInterceptors([jwtAuthInterceptor, rfc9457ErrorInterceptor])),
    { provide: API_BASE_URL, useValue: apiBaseUrl },
  ],
};
