import { describe, expect, it } from 'vitest';
import { AnalyticsValidationException } from '../exceptions/analytics-domain.exception.js';
import { UtcDateRange, buildPeriodMetrics } from './analytics.model.js';

describe('UtcDateRange and buildPeriodMetrics', () => {
  it('defaults to last 7 UTC days ending today when from and to are omitted', () => {
    const now = new Date('2026-11-17T23:59:59.000Z');
    const range = UtcDateRange.resolve(undefined, undefined, now);

    expect(range.from).toBe('2026-11-11');
    expect(range.to).toBe('2026-11-17');
    expect(range.days()).toHaveLength(7);
  });

  it('rejects inverted ranges, non-calendar dates and spans exceeding 90 days', () => {
    expect(() => UtcDateRange.resolve('2026-11-15', '2026-11-10')).toThrow(
      AnalyticsValidationException,
    );
    expect(() => UtcDateRange.resolve('2026-02-30', '2026-03-02')).toThrow(
      AnalyticsValidationException,
    );
    expect(() => UtcDateRange.resolve('not-a-date', '2026-11-10')).toThrow(
      AnalyticsValidationException,
    );
    // Express entrega ?from=a&from=b como arreglo: debe ser 422 y no un TypeError (500).
    expect(() => UtcDateRange.resolve(['2026-11-01', '2026-11-02'], '2026-11-10')).toThrow(
      AnalyticsValidationException,
    );
    expect(() => UtcDateRange.resolve('2026-11-01', ['2026-11-10'])).toThrow(
      AnalyticsValidationException,
    );
    expect(() => UtcDateRange.resolve('2026-01-01', '2026-04-01')).toThrow(
      AnalyticsValidationException,
    );
  });

  it('allows exactly 90 inclusive days', () => {
    const range = UtcDateRange.resolve('2026-01-01', '2026-03-31');
    expect(range.days()).toHaveLength(90);
  });

  it('allows only last 7 UTC days on basic plan', () => {
    const now = new Date('2026-11-19T12:00:00.000Z');
    const recentSeven = UtcDateRange.resolve('2026-11-13', '2026-11-19', now);
    const eightDays = UtcDateRange.resolve('2026-11-12', '2026-11-19', now);
    const historicalThree = UtcDateRange.resolve('2026-11-01', '2026-11-03', now);

    expect(recentSeven.isAllowedForBasicPlan(now)).toBe(true);
    expect(eightDays.isAllowedForBasicPlan(now)).toBe(false);
    expect(historicalThree.isAllowedForBasicPlan(now)).toBe(false);
  });

  it('fills zero gaps across non-consecutive days and orders topLinks descending', () => {
    const range = UtcDateRange.resolve('2026-11-10', '2026-11-13');
    const result = buildPeriodMetrics(
      range,
      [
        { date: '2026-11-10', visits: 5 },
        { date: '2026-11-13', visits: 2 },
      ],
      [
        { date: '2026-11-10', linkId: 'link-b', clicks: 1 },
        { date: '2026-11-12', linkId: 'link-a', clicks: 4 },
        { date: '2026-11-13', linkId: 'link-b', clicks: 2 },
      ],
    );

    expect(result.period).toEqual({
      from: '2026-11-10',
      to: '2026-11-13',
      totalVisits: 7,
      totalClicks: 7,
    });
    expect(result.dailySeries).toEqual([
      { date: '2026-11-10', visits: 5, clicks: 1 },
      { date: '2026-11-11', visits: 0, clicks: 0 },
      { date: '2026-11-12', visits: 0, clicks: 4 },
      { date: '2026-11-13', visits: 2, clicks: 2 },
    ]);
    expect(result.topLinks).toEqual([
      { linkId: 'link-a', targetType: 'LINK', clicks: 4 },
      { linkId: 'link-b', targetType: 'LINK', clicks: 3 },
    ]);
  });
});
