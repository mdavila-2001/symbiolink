import { describe, expect, it } from 'vitest';
import {
  BASICO_ANALYTICS_MAX_DAYS,
  buildUtcPresetRange,
  countInclusiveUtcDays,
  MAX_ANALYTICS_RANGE_DAYS,
  validateUtcDateRange,
} from './analytics-api.model';

describe('analytics-api.model UTC date helpers', () => {
  it('Given a 7-day preset and reference UTC day, When built, Then from..to spans 7 inclusive days', () => {
    const range = buildUtcPresetRange(BASICO_ANALYTICS_MAX_DAYS, '2026-11-17');
    expect(range).toEqual({ from: '2026-11-11', to: '2026-11-17' });
    expect(countInclusiveUtcDays(range.from, range.to)).toBe(7);
  });

  it('Given an inverted date range, When validated, Then returns explanatory error', () => {
    expect(validateUtcDateRange('2026-11-18', '2026-11-10', MAX_ANALYTICS_RANGE_DAYS)).toContain(
      'posterior',
    );
  });

  it('Given a range exceeding 90 days, When validated, Then returns max range error', () => {
    expect(validateUtcDateRange('2026-01-01', '2026-06-01', MAX_ANALYTICS_RANGE_DAYS)).toContain(
      '90 días',
    );
  });

  it('Given a valid 30-day range, When validated against 90 max days, Then returns null', () => {
    expect(validateUtcDateRange('2026-10-19', '2026-11-17', MAX_ANALYTICS_RANGE_DAYS)).toBeNull();
  });
});
