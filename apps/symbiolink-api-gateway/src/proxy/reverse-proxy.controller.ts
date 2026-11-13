import { Readable } from 'node:stream';
import {
  All,
  BadGatewayException,
  Controller,
  HttpException,
  Inject,
  NotFoundException,
  Req,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import type { AuthenticatedRequest } from '../auth/identity.js';
import {
  GATEWAY_CONFIG,
  type GatewayConfig,
} from '../config/gateway-config.js';
import { resolveService } from './service-routes.js';
import {
  buildUpstreamHeaders,
  copyResponseHeaders,
} from './upstream-headers.js';

const UPSTREAM_TIMEOUT_MS = 30_000;
const PROBLEM_JSON = 'application/problem+json';
const ERROR_STATUS_FLOOR = 400;
const UNKNOWN_IP = 'unknown';

type UpstreamResponse = Awaited<ReturnType<typeof fetch>>;
type UpstreamInit = NonNullable<Parameters<typeof fetch>[1]>;

function carriesBody(request: AuthenticatedRequest): boolean {
  const length = request.headers['content-length'];
  return (
    (length !== undefined && length !== '0') ||
    request.headers['transfer-encoding'] !== undefined
  );
}

@Controller()
export class ReverseProxyController {
  constructor(
    @Inject(GATEWAY_CONFIG)
    private readonly config: Pick<GatewayConfig, 'services'>,
  ) {}

  @All('*path')
  async forward(
    @Req() request: AuthenticatedRequest,
    @Res() response: Response,
  ): Promise<void> {
    const upstream = await this.send(request);
    if (this.isOpaqueError(upstream)) await this.rejectOpaqueError(upstream);
    this.relay(upstream, response);
  }

  private async send(request: AuthenticatedRequest): Promise<UpstreamResponse> {
    const baseUrl = this.targetOf(request.originalUrl);
    try {
      return await fetch(
        `${baseUrl}${request.originalUrl}`,
        this.buildInit(request),
      );
    } catch (cause) {
      throw new BadGatewayException('Downstream service unavailable', {
        cause,
      });
    }
  }

  private targetOf(url: string): string {
    const service = resolveService(url);
    if (!service) throw new NotFoundException('No route for this path');
    return this.config.services[service];
  }

  private buildInit(request: AuthenticatedRequest): UpstreamInit {
    const init: UpstreamInit & { duplex?: 'half' } = {
      method: request.method,
      headers: buildUpstreamHeaders(
        request.headers,
        request.ip ?? UNKNOWN_IP,
        request.identity,
      ),
      redirect: 'manual',
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    };
    const rawBody = (request as AuthenticatedRequest & { rawBody?: Buffer }).rawBody;
    if (rawBody !== undefined) {
      init.body = new Uint8Array(rawBody);
    } else if (carriesBody(request)) {
      init.body = Readable.toWeb(request) as unknown as NonNullable<
        UpstreamInit['body']
      >;
      init.duplex = 'half';
    }
    return init;
  }

  private isOpaqueError(upstream: UpstreamResponse): boolean {
    const contentType = upstream.headers.get('content-type') ?? '';
    return (
      upstream.status >= ERROR_STATUS_FLOOR &&
      !contentType.includes(PROBLEM_JSON)
    );
  }

  private async rejectOpaqueError(upstream: UpstreamResponse): Promise<never> {
    await upstream.body?.cancel();
    throw new HttpException(
      'Downstream service returned an error',
      upstream.status,
    );
  }

  private relay(upstream: UpstreamResponse, response: Response): void {
    response.status(upstream.status);
    copyResponseHeaders(upstream.headers, response);
    if (!upstream.body) {
      response.end();
      return;
    }
    const source = Readable.fromWeb(
      upstream.body as unknown as Parameters<typeof Readable.fromWeb>[0],
    );
    source.on('error', () => response.destroy());
    source.pipe(response);
  }
}
