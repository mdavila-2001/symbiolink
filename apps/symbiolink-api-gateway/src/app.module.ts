import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { Redis } from 'ioredis';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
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
import { CorsWhitelistMiddleware } from './security/cors-whitelist.middleware.js';

@Module({
  controllers: [AppController, ReverseProxyController],
  providers: [
    AppService,
    { provide: GATEWAY_CONFIG, useFactory: () => loadGatewayConfig() },
    {
      provide: RATE_LIMIT_COUNTER,
      inject: [GATEWAY_CONFIG],
      useFactory: (config: GatewayConfig) =>
        new RedisRateLimitCounter(
          new Redis(config.redisUrl, { lazyConnect: true }),
        ),
    },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
    { provide: APP_GUARD, useClass: RedisRateLimiterGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorsWhitelistMiddleware).forRoutes('{*path}');
  }
}
