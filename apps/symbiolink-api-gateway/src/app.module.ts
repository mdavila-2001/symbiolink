import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import express, { type Request } from 'express';
import { Redis } from 'ioredis';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { JwtAuthGuard } from './auth/jwt-auth.guard.js';
import {
  RedisTokenBlacklist,
  TOKEN_BLACKLIST,
} from './auth/token-blacklist.js';
import { loadTokenVerifier, TOKEN_VERIFIER } from './auth/token-verifier.js';
import { ProblemDetailsFilter } from './common/problem-details.filter.js';
import {
  GATEWAY_CONFIG,
  loadGatewayConfig,
  type GatewayConfig,
} from './config/gateway-config.js';
import { ReverseProxyController } from './proxy/reverse-proxy.controller.js';
import {
  RATE_LIMIT_COUNTER,
  RedisRateLimitCounter,
} from './rate-limit/redis-rate-limit-counter.js';
import { RedisRateLimiterGuard } from './rate-limit/redis-rate-limiter.guard.js';
import { connectRedisClient, REDIS_CLIENT } from './redis/redis-client.js';
import { CorsWhitelistMiddleware } from './security/cors-whitelist.middleware.js';

@Module({
  controllers: [AppController, ReverseProxyController],
  providers: [
    AppService,
    { provide: GATEWAY_CONFIG, useFactory: () => loadGatewayConfig() },
    {
      provide: REDIS_CLIENT,
      inject: [GATEWAY_CONFIG],
      useFactory: (config: GatewayConfig) =>
        connectRedisClient(config.redisUrl),
    },
    {
      provide: RATE_LIMIT_COUNTER,
      inject: [REDIS_CLIENT],
      useFactory: (redis: Redis) => new RedisRateLimitCounter(redis),
    },
    {
      provide: TOKEN_BLACKLIST,
      inject: [REDIS_CLIENT],
      useFactory: (redis: Redis) => new RedisTokenBlacklist(redis),
    },
    {
      provide: TOKEN_VERIFIER,
      inject: [GATEWAY_CONFIG],
      useFactory: (config: GatewayConfig) =>
        loadTokenVerifier(config.jwtPublicKeyPath),
    },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
    { provide: APP_GUARD, useClass: RedisRateLimiterGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorsWhitelistMiddleware).forRoutes('{*path}');
    consumer
      .apply(
        express.json({
          limit: '16kb',
          verify: (req, _res, buf) => {
            (req as Request & { rawBody?: Buffer }).rawBody = buf;
          },
        }),
      )
      .forRoutes({ path: 'api/v1/analytics/visits', method: RequestMethod.POST });
  }
}
