import type { ClickTargetType } from '../../domain/models/analytics.model.js';

export interface VisitBeaconDto {
  readonly profileId: string;
  readonly username?: string | null;
  readonly referrer?: string | null;
}

export interface LinkClickInput {
  readonly linkId: string;
  readonly profileId: string;
  readonly targetType?: ClickTargetType;
  readonly referrer?: string;
}

export interface ProfileMappingInput {
  readonly profileId: string;
  readonly accountId: string;
  readonly username: string;
}

export interface DashboardQuery {
  readonly profileId: string;
  readonly accountId?: string;
  readonly from?: string;
  readonly to?: string;
}

export interface DashboardLinkDto {
  readonly linkId: string;
  readonly targetType: ClickTargetType;
  readonly todayClicks: number;
  readonly totalClicks: number;
}

export interface DashboardPeriodDto {
  readonly from: string;
  readonly to: string;
  readonly totalVisits: number;
  readonly totalClicks: number;
}

export interface DashboardDailyPointDto {
  readonly date: string;
  readonly visits: number;
  readonly clicks: number;
}

export interface DashboardTopLinkDto {
  readonly linkId: string;
  readonly targetType: ClickTargetType;
  readonly clicks: number;
}

export interface DashboardResponse {
  readonly profileId: string;
  readonly todayVisits: number;
  readonly totalVisits: number;
  readonly todayClicks: number;
  readonly totalClicks: number;
  readonly standardLinkClicks: number;
  readonly socialLinkClicks: number;
  readonly links: readonly DashboardLinkDto[];
  readonly period: DashboardPeriodDto;
  readonly dailySeries: readonly DashboardDailyPointDto[];
  readonly topLinks: readonly DashboardTopLinkDto[];
}
