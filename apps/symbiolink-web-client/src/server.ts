import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';
import { createApiProxy } from './server/api-proxy.adapter';
import {
  API_PROXY_MOUNT_PATH,
  LOCAL_MEDIA_MOUNT_PATH,
  readGatewayUrl,
  readLocalMediaOrigin,
  REDIRECT_PROXY_ROUTE,
  UPSTREAM_TIMEOUT_MS,
} from './server/api-proxy.config';
import { createLocalMediaProxy } from './server/media-proxy.adapter';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * Same-origin API: el navegador llama a `/api/v1/...` en este servidor y se reenvía al gateway
 * (`API_GATEWAY_URL`). Va antes de `express.static` y del renderizado de Angular.
 */
const gatewayProxy = createApiProxy({
  gatewayUrl: readGatewayUrl(process.env),
  timeoutMs: UPSTREAM_TIMEOUT_MS,
});
app.use(API_PROXY_MOUNT_PATH, gatewayProxy);
/** Solo con segmento: `/go` a secas sigue siendo la página de un usuario llamado `go`. */
app.get(REDIRECT_PROXY_ROUTE, gatewayProxy);
const localMediaOrigin = readLocalMediaOrigin(process.env);
if (localMediaOrigin !== undefined) {
  app.use(
    LOCAL_MEDIA_MOUNT_PATH,
    createLocalMediaProxy({ targetOrigin: localMediaOrigin, timeoutMs: UPSTREAM_TIMEOUT_MS }),
  );
}

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then((response) => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
