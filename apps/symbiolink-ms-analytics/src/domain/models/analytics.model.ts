import { AnalyticsValidationException } from '../exceptions/analytics-domain.exception.js';

export const DEFAULT_RANGE_DAYS = 7;
export const BASIC_MAX_RANGE_DAYS = 7;
export const MAX_RANGE_DAYS = 90;
export const MAX_REFERRER_LENGTH = 512;
export const MAX_USERNAME_LENGTH = 64;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 86_400_000;
const UTC_MIDNIGHT_SUFFIX = 'T00:00:00.000Z';
const ISO_DATE_LENGTH = 10;

export type ClickTargetType = 'LINK' | 'SOCIAL';

export function normalizeTargetType(raw: unknown): ClickTargetType {
  return typeof raw === 'string' && raw.trim().toUpperCase() === 'SOCIAL' ? 'SOCIAL' : 'LINK';
}

export interface DailyVisitRow {
  readonly date: string;
  readonly visits: number;
}

export interface DailyLinkClickRow {
  readonly date: string;
  readonly linkId: string;
  readonly clicks: number;
  readonly targetType?: ClickTargetType;
}

export interface DailySeriesPoint {
  readonly date: string;
  readonly visits: number;
  readonly clicks: number;
}

export interface TopLinkMetric {
  readonly linkId: string;
  readonly clicks: number;
  readonly targetType: ClickTargetType;
}

export interface PeriodSummary {
  readonly from: string;
  readonly to: string;
  readonly totalVisits: number;
  readonly totalClicks: number;
}

export interface PeriodMetrics {
  readonly period: PeriodSummary;
  readonly dailySeries: readonly DailySeriesPoint[];
  readonly topLinks: readonly TopLinkMetric[];
}

export interface ProfileVisitRecord {
  readonly profileId: string;
  readonly referrer?: string;
}

export interface ProfileVisitedEvent {
  readonly eventId: string;
  readonly profileId: string;
  readonly username?: string;
  readonly referrer?: string;
  readonly occurredAt: string;
}

export interface AccountAnalyticsEntitlements {
  readonly accountId: string;
  readonly planCode: string;
  readonly advancedAnalytics: boolean;
  readonly version: number;
}

export function assertValidUuid(raw: unknown, fieldName = 'profileId'): string {
  if (typeof raw !== 'string' || !UUID_REGEX.test(raw)) {
    throw new AnalyticsValidationException(`Invalid ${fieldName} format. Expected valid UUID.`);
  }
  return raw;
}

export function normalizeOptionalText(
  value: unknown,
  maxLength: number,
  fieldName: string,
): string | undefined {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new AnalyticsValidationException(
      `Invalid ${fieldName}. Expected string with at most ${maxLength} characters.`,
    );
  }
  return value.length > 0 ? value : undefined;
}

export class UtcDateRange {
  private constructor(
    public readonly from: string,
    public readonly to: string,
  ) {}

  public static resolve(rawFrom?: unknown, rawTo?: unknown, now: Date = new Date()): UtcDateRange {
    const today = formatUtcDate(now);
    const toDate = rawTo !== undefined ? parseUtcDate(rawTo, 'to') : today;
    const defaultFrom = addUtcDays(toDate, -(DEFAULT_RANGE_DAYS - 1));
    const fromDate = rawFrom !== undefined ? parseUtcDate(rawFrom, 'from') : defaultFrom;
    return UtcDateRange.validateSpan(fromDate, toDate);
  }

  private static validateSpan(fromDate: string, toDate: string): UtcDateRange {
    if (fromDate > toDate) {
      throw new AnalyticsValidationException("'from' date must not be after 'to' date.");
    }
    const spanDays = diffDaysInclusive(fromDate, toDate);
    if (spanDays > MAX_RANGE_DAYS) {
      throw new AnalyticsValidationException(
        `Requested date range spans ${spanDays} days; maximum allowed is ${MAX_RANGE_DAYS} days.`,
      );
    }
    return new UtcDateRange(fromDate, toDate);
  }

  public days(): readonly string[] {
    const span = diffDaysInclusive(this.from, this.to);
    return Array.from({ length: span }, (_, index) => addUtcDays(this.from, index));
  }

  public spanDays(): number {
    return diffDaysInclusive(this.from, this.to);
  }

  public isAllowedForBasicPlan(now: Date = new Date()): boolean {
    const today = formatUtcDate(now);
    const earliestAllowed = addUtcDays(today, -(BASIC_MAX_RANGE_DAYS - 1));
    return this.spanDays() <= BASIC_MAX_RANGE_DAYS && this.from >= earliestAllowed;
  }
}

export function buildPeriodMetrics(
  range: UtcDateRange,
  visitRows: readonly DailyVisitRow[],
  clickRows: readonly DailyLinkClickRow[],
): PeriodMetrics {
  const visitsByDay = indexVisitsByDay(visitRows);
  const clicksByDay = indexClicksByDay(clickRows);
  const dailySeries = range.days().map((date) => ({
    date,
    visits: visitsByDay.get(date) ?? 0,
    clicks: clicksByDay.get(date) ?? 0,
  }));
  const topLinks = aggregateTopLinks(clickRows);
  return {
    period: {
      from: range.from,
      to: range.to,
      totalVisits: sumCounts(dailySeries.map((point) => point.visits)),
      totalClicks: sumCounts(dailySeries.map((point) => point.clicks)),
    },
    dailySeries,
    topLinks,
  };
}

function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, ISO_DATE_LENGTH);
}

function parseUtcDate(raw: unknown, fieldName: string): string {
  if (typeof raw !== 'string') {
    throw new AnalyticsValidationException(`Invalid '${fieldName}' date. Expected a single YYYY-MM-DD value.`);
  }
  const trimmed = raw.trim();
  if (!ISO_DATE_REGEX.test(trimmed)) {
    throw new AnalyticsValidationException(`Invalid '${fieldName}' date. Expected YYYY-MM-DD.`);
  }
  const parsed = new Date(utcMidnight(trimmed));
  if (Number.isNaN(parsed.getTime()) || formatUtcDate(parsed) !== trimmed) {
    throw new AnalyticsValidationException(`Invalid calendar '${fieldName}' date: ${trimmed}.`);
  }
  return trimmed;
}

function utcMidnight(isoDate: string): string {
  return `${isoDate}${UTC_MIDNIGHT_SUFFIX}`;
}

function utcMidnightMs(isoDate: string): number {
  return Date.parse(utcMidnight(isoDate));
}

function addUtcDays(isoDate: string, deltaDays: number): string {
  const epochMs = utcMidnightMs(isoDate) + deltaDays * MS_PER_DAY;
  return formatUtcDate(new Date(epochMs));
}

function diffDaysInclusive(fromDate: string, toDate: string): number {
  const delta = utcMidnightMs(toDate) - utcMidnightMs(fromDate);
  return Math.floor(delta / MS_PER_DAY) + 1;
}

function indexVisitsByDay(rows: readonly DailyVisitRow[]): Map<string, number> {
  const result = new Map<string, number>();
  for (const row of rows) {
    result.set(row.date, (result.get(row.date) ?? 0) + row.visits);
  }
  return result;
}

function indexClicksByDay(rows: readonly DailyLinkClickRow[]): Map<string, number> {
  const result = new Map<string, number>();
  for (const row of rows) {
    result.set(row.date, (result.get(row.date) ?? 0) + row.clicks);
  }
  return result;
}

function aggregateTopLinks(rows: readonly DailyLinkClickRow[]): TopLinkMetric[] {
  const totals = new Map<string, { clicks: number; targetType: ClickTargetType }>();
  for (const row of rows) {
    const prev = totals.get(row.linkId);
    const resolvedType = normalizeTargetType(row.targetType ?? prev?.targetType);
    totals.set(row.linkId, { clicks: (prev?.clicks ?? 0) + row.clicks, targetType: resolvedType });
  }
  return [...totals.entries()]
    .map(([linkId, item]) => ({ linkId, targetType: item.targetType, clicks: item.clicks }))
    .sort((a, b) => b.clicks - a.clicks || a.linkId.localeCompare(b.linkId));
}

function sumCounts(values: readonly number[]): number {
  return values.reduce((acc, current) => acc + current, 0);
}
