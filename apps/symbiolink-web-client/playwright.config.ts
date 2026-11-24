import { defineConfig } from '@playwright/test';

/**
 * E2E de navegador del Sprint 01. No levanta ningún servidor: el stack real lo gobierna Docker Compose
 * (`infra/docker/docker-compose.e2e.yml`) y el navegador entra por la imagen del web-client en :4200, con el
 * proxy SSR `/api/*` hacia el gateway. Usa el Chrome instalado (`channel: 'chrome'`), sin descargar navegadores.
 */
export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.e2e.spec.ts',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: process.env['WEB_CLIENT_URL'] ?? 'http://localhost:4200',
    channel: 'chrome',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
