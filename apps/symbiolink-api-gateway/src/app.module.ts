import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { ProblemDetailsFilter } from './common/problem-details.filter.js';
import { GATEWAY_CONFIG, loadGatewayConfig } from './config/gateway-config.js';
import { CorsWhitelistMiddleware } from './security/cors-whitelist.middleware.js';

@Module({
  controllers: [AppController],
  providers: [
    AppService,
    { provide: GATEWAY_CONFIG, useFactory: () => loadGatewayConfig() },
    { provide: APP_FILTER, useClass: ProblemDetailsFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorsWhitelistMiddleware).forRoutes('{*path}');
  }
}
