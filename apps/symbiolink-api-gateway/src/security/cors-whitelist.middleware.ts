import {
  ForbiddenException,
  HttpStatus,
  Inject,
  Injectable,
  NestMiddleware,
} from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import {
  GATEWAY_CONFIG,
  type GatewayConfig,
} from '../config/gateway-config.js';

const PREFLIGHT_METHOD = 'OPTIONS';
const ALLOWED_METHODS = 'GET,POST,PUT,PATCH,DELETE,OPTIONS';
const ALLOWED_HEADERS = 'Authorization,Content-Type';
// Sin esto el navegador oculta estas cabeceras a un cliente de otro origen (Retry-After en 409/423/429, Location en 201).
const EXPOSED_HEADERS = 'Retry-After,Location';

@Injectable()
export class CorsWhitelistMiddleware implements NestMiddleware {
  constructor(
    @Inject(GATEWAY_CONFIG)
    private readonly config: Pick<GatewayConfig, 'corsAllowedOrigins'>,
  ) {}

  use(request: Request, response: Response, next: NextFunction): void {
    const origin = request.headers.origin;
    if (!origin) return next();
    if (!this.config.corsAllowedOrigins.includes(origin)) {
      throw new ForbiddenException('Origin not allowed');
    }
    this.allow(response, origin);
    if (request.method === PREFLIGHT_METHOD) {
      response.sendStatus(HttpStatus.NO_CONTENT);
      return;
    }
    next();
  }

  private allow(response: Response, origin: string): void {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Access-Control-Allow-Methods', ALLOWED_METHODS);
    response.setHeader('Access-Control-Allow-Headers', ALLOWED_HEADERS);
    response.setHeader('Access-Control-Expose-Headers', EXPOSED_HEADERS);
    response.setHeader('Vary', 'Origin');
  }
}
