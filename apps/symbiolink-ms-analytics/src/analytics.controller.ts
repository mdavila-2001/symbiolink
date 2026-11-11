import {
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Body,
} from '@nestjs/common';
import { AnalyticsService } from './analytics.service.js';
import type { DashboardResponse, VisitBeaconDto } from './analytics.dto.js';

@Controller()
export class AnalyticsController {
  constructor(private readonly service: AnalyticsService) {}

  @Get('health')
  getHealth(): { status: string } {
    return { status: 'ok' };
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
