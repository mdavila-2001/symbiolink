import { mergeApplicationConfig, ApplicationConfig } from '@angular/core';
import { provideServerRendering, withRoutes } from '@angular/ssr';
import { readGatewayUrl } from '../server/api-proxy.config';
import { API_BASE_URL } from './core/config/api-config.token';
import { appConfig } from './app.config';
import { serverRoutes } from './app.routes.server';

function resolveServerApiBaseUrl(): string {
  const env = typeof process !== 'undefined' ? process.env : {};
  return `${readGatewayUrl(env)}/api/v1`;
}

const serverConfig: ApplicationConfig = {
  providers: [
    provideServerRendering(withRoutes(serverRoutes)),
    { provide: API_BASE_URL, useFactory: resolveServerApiBaseUrl },
  ],
};

export const config = mergeApplicationConfig(appConfig, serverConfig);
