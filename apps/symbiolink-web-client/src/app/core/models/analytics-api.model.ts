export type ClickTargetType = 'LINK' | 'SOCIAL';

export interface AnalyticsLinkDto {
  readonly linkId: string;
  readonly targetType?: ClickTargetType;
  readonly todayClicks: number;
  readonly totalClicks: number;
}

export interface AnalyticsPeriodDto {
  readonly from: string;
  readonly to: string;
  readonly totalVisits: number;
  readonly totalClicks: number;
}

export interface AnalyticsDailyPointDto {
  readonly date: string;
  readonly visits: number;
  readonly clicks: number;
}

export interface AnalyticsTopLinkDto {
  readonly linkId: string;
  readonly targetType?: ClickTargetType;
  readonly clicks: number;
}

export interface AnalyticsDashboardDto {
  readonly profileId: string;
  readonly todayVisits: number;
  readonly totalVisits: number;
  readonly todayClicks: number;
  readonly totalClicks: number;
  readonly standardLinkClicks?: number;
  readonly socialLinkClicks?: number;
  readonly links: readonly AnalyticsLinkDto[];
  readonly period: AnalyticsPeriodDto;
  readonly dailySeries: readonly AnalyticsDailyPointDto[];
  readonly topLinks: readonly AnalyticsTopLinkDto[];
}

export interface AnalyticsDateRangeQuery {
  readonly from?: string;
  readonly to?: string;
}

export type StatsRangePreset = '7D' | '30D' | 'CUSTOM';

export const MAX_ANALYTICS_RANGE_DAYS = 90;
export const BASICO_ANALYTICS_MAX_DAYS = 7;
export const PRO_PRESET_DAYS = 30;
const MS_PER_DAY = 86_400_000;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function todayUtcIsoDate(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function buildUtcPresetRange(
  daysInclusive: number,
  todayIso: string = todayUtcIsoDate(),
): { readonly from: string; readonly to: string } {
  const safeDays = Math.max(1, Math.min(daysInclusive, MAX_ANALYTICS_RANGE_DAYS));
  const endMs = Date.parse(`${todayIso}T00:00:00Z`);
  const startMs = endMs - (safeDays - 1) * MS_PER_DAY;
  return {
    from: new Date(startMs).toISOString().slice(0, 10),
    to: todayIso,
  };
}

export function countInclusiveUtcDays(fromIso: string, toIso: string): number | null {
  if (!ISO_DATE_REGEX.test(fromIso) || !ISO_DATE_REGEX.test(toIso)) {
    return null;
  }
  const fromMs = Date.parse(`${fromIso}T00:00:00Z`);
  const toMs = Date.parse(`${toIso}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) {
    return null;
  }
  return Math.floor((toMs - fromMs) / MS_PER_DAY) + 1;
}

export function validateUtcDateRange(
  fromIso: string,
  toIso: string,
  maxDays: number = MAX_ANALYTICS_RANGE_DAYS,
): string | null {
  if (!ISO_DATE_REGEX.test(fromIso) || !ISO_DATE_REGEX.test(toIso)) {
    return 'Indica fechas válidas en formato AAAA-MM-DD.';
  }
  const span = countInclusiveUtcDays(fromIso, toIso);
  if (span === null) {
    return 'La fecha inicial no puede ser posterior a la fecha final.';
  }
  if (span > maxDays) {
    return `El rango máximo permitido es de ${maxDays} días UTC.`;
  }
  return null;
}
