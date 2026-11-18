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
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import type {
  DashboardResponse,
  VisitBeaconDto,
} from '../../application/dto/analytics.dto.js';
import { GetDashboardUseCase } from '../../application/use-cases/get-dashboard.use-case.js';
import { RecordVisitUseCase } from '../../application/use-cases/record-visit.use-case.js';
import {
  AmqpConsumerAdapter,
  type ConsumerHealthStatus,
} from '../../infrastructure/messaging/amqp-consumer.adapter.js';

@Controller()
export class AnalyticsController {
  public constructor(
    private readonly recordVisitUseCase: RecordVisitUseCase,
    private readonly getDashboardUseCase: GetDashboardUseCase,
    @Optional() private readonly amqpConsumer?: AmqpConsumerAdapter,
  ) {}

  @Get('health')
  public getHealth(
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
  public async recordVisit(@Body() dto: VisitBeaconDto): Promise<{ status: string }> {
    return this.recordVisitUseCase.execute(dto);
  }

  @Get('api/v1/analytics/profiles/:id/dashboard')
  public async getDashboard(
    @Param('id') profileId: string,
    @Headers('x-account-id') accountId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<DashboardResponse> {
    return this.getDashboardUseCase.execute({
      profileId,
      accountId,
      from,
      to,
    });
  }
}
