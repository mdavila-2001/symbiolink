import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Optional,
  Param,
  Post,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { AnalyticsService } from './analytics.service.js';
import type { DashboardResponse, VisitBeaconDto } from './analytics.dto.js';
import { AmqpConsumerService, type ConsumerHealthStatus } from './amqp-consumer.service.js';

@Controller()
export class AnalyticsController {
  constructor(
    private readonly service: AnalyticsService,
    @Optional() private readonly amqpConsumer?: AmqpConsumerService,
  ) {}

  @Get('health')
  getHealth(
    @Res({ passthrough: true }) res: Response,
  ): { status: 'ok' | 'degraded'; consumer: ConsumerHealthStatus } {
    const consumer = this.amqpConsumer?.getHealthStatus() ?? 'disabled';
    const healthy = consumer !== 'disconnected';
    res.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return {
      status: healthy ? 'ok' : 'degraded',
      consumer,
    };
  }

  @Post('api/v1/analytics/visits')
  @HttpCode(HttpStatus.ACCEPTED)
  async recordVisit(@Body() dto: VisitBeaconDto): Promise<{ status: string }> {
    return this.service.recordVisit(dto);
  }

  @Get('api/v1/analytics/profiles/:id/dashboard')
  async getDashboard(
    @Param('id') profileId: string,
    @Headers('x-account-id') accountId?: string,
  ): Promise<DashboardResponse> {
    return this.service.getDashboard(profileId, accountId);
  }
}
