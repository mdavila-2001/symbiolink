import { describe, expect, it } from 'vitest';
import { toUserProfileSummary, type ProfileDto } from './profile-api.model';
import {
  calculateGracePeriodRemainingDays,
  calculateRefundEstimate,
  monthlyPriceLabel,
  quotaLimitLabel,
  toAccountQuotaSummary,
  UNLIMITED_QUOTA,
  type AccountPlanDto,
} from './plan.model';
import type { UserProfileSummary } from './bio-link.model';

const BASIC: AccountPlanDto = {
  subscriptionId: 's1',
  accountId: 'a1',
  tier: 'BASICO',
  name: 'Plan Básico',
  status: 'ACTIVE',
  price: 0,
  currency: 'USD',
  currentPeriodStart: '2026-11-07T12:00:00Z',
  currentPeriodEnd: null,
  entitlements: { maxProfiles: 1, maxActiveLinks: 5, premiumTemplates: false, removeBranding: false, scheduledLinks: false, advancedAnalytics: false },
};
const PRO: AccountPlanDto = {
  ...BASIC,
  tier: 'PRO',
  price: 9.99,
  entitlements: { ...BASIC.entitlements, maxProfiles: 10, maxActiveLinks: -1, premiumTemplates: true },
};

describe('toAccountQuotaSummary', () => {
  it('Given the basic plan, When mapped, Then limits and price come from the backend', () => {
    expect(toAccountQuotaSummary(BASIC, { usedProfiles: 1, usedActiveLinks: 3 })).toEqual({
      planCode: 'BASICO',
      usedProfiles: 1,
      maxProfiles: 1,
      usedActiveLinks: 3,
      maxActiveLinks: 5,
      monthlyPriceLabel: '$0.00 / mes',
    });
  });

  it('Given -1 links (unlimited), When mapped, Then the limit is infinite and never blocks', () => {
    const quota = toAccountQuotaSummary(PRO, { usedProfiles: 1, usedActiveLinks: 500 });

    expect(quota.maxActiveLinks).toBe(UNLIMITED_QUOTA);
    expect(quota.usedActiveLinks >= quota.maxActiveLinks).toBe(false);
    expect(quota.monthlyPriceLabel).toBe('$9.99 / mes');
  });

  it('Given limits, When labelled, Then infinite shows the infinity sign', () => {
    expect(quotaLimitLabel(5)).toBe('5');
    expect(quotaLimitLabel(UNLIMITED_QUOTA)).toBe('∞');
    expect(monthlyPriceLabel(PRO)).toBe('$9.99 / mes');
  });
});

describe('toUserProfileSummary', () => {
  const base = { id: 'demo', accountId: 'demo', username: 'valeria.arch', displayName: 'Valeria', bio: 'bio', status: 'ACTIVE' } as UserProfileSummary;

  it('Given an ACTIVE profile, When mapped, Then api fields override and the rest is kept', () => {
    const dto: ProfileDto = { id: 'p1', username: 'ana_01', displayName: 'Ana', status: 'ACTIVE' };

    expect(toUserProfileSummary(dto, 'acc-1', base)).toMatchObject({
      id: 'p1', accountId: 'acc-1', username: 'ana_01', displayName: 'Ana', bio: 'bio', status: 'ACTIVE',
    });
  });

  it('Given a PENDING profile without username, When mapped, Then the base username is kept', () => {
    const dto: ProfileDto = { id: 'p1', username: null, displayName: 'Ana', status: 'PENDING' };

    expect(toUserProfileSummary(dto, 'acc-1', base).username).toBe('valeria.arch');
  });

  it('Given a SUSPENDED profile, When mapped, Then it stays suspended', () => {
    const dto: ProfileDto = { id: 'p1', username: 'ana', displayName: 'Ana', status: 'SUSPENDED' };

    expect(toUserProfileSummary(dto, 'acc-1', base).status).toBe('SUSPENDED');
  });
});

describe('calculateGracePeriodRemainingDays', () => {
  it('Given absent or invalid pastDueSince, When evaluated, Then it returns undefined without inventing days', () => {
    expect(calculateGracePeriodRemainingDays(undefined)).toBeUndefined();
    expect(calculateGracePeriodRemainingDays(null)).toBeUndefined();
    expect(calculateGracePeriodRemainingDays('invalid-date')).toBeUndefined();
  });

  it('Given a valid pastDueSince timestamp, When evaluated against 7-day grace period, Then it returns remaining days', () => {
    const start = '2026-11-10T12:00:00Z';

    expect(calculateGracePeriodRemainingDays(start, new Date('2026-11-10T15:00:00Z'))).toBe(7);
    expect(calculateGracePeriodRemainingDays(start, new Date('2026-11-13T12:00:00Z'))).toBe(4);
    expect(calculateGracePeriodRemainingDays(start, new Date('2026-11-17T12:00:00Z'))).toBe(0);
    expect(calculateGracePeriodRemainingDays(start, new Date('2026-11-20T12:00:00Z'))).toBe(0);
  });
});

describe('calculateRefundEstimate', () => {
  const paidAt = '2026-11-01T10:00:00Z';
  const amountMinor = 999;

  it('Given absent paidAt or non-positive amount, When evaluated, Then it returns undefined', () => {
    expect(calculateRefundEstimate(null, amountMinor, new Date('2026-11-02T10:00:00Z'))).toBeUndefined();
    expect(calculateRefundEstimate(undefined, amountMinor, new Date('2026-11-02T10:00:00Z'))).toBeUndefined();
    expect(calculateRefundEstimate(paidAt, 0, new Date('2026-11-02T10:00:00Z'))).toBeUndefined();
  });

  it('Given a payment within 48 hours (1 day and exact 48h boundary), When evaluated, Then 100% is estimated', () => {
    const afterOneDay = calculateRefundEstimate(paidAt, amountMinor, new Date('2026-11-02T10:00:00Z'));
    expect(afterOneDay).toEqual({
      amountMinor: 999,
      refundMinor: 999,
      usedDays: 1,
      policy: 'FULL_100_PERCENT',
      eligible: true,
    });

    const exact48h = calculateRefundEstimate(paidAt, amountMinor, new Date('2026-11-03T10:00:00Z'));
    expect(exact48h?.refundMinor).toBe(999);
    expect(exact48h?.policy).toBe('FULL_100_PERCENT');
  });

  it('Given a payment of 999 cents with 10 days of usage (> 48h), When evaluated, Then prorated refund is 666 cents', () => {
    const afterTenDays = calculateRefundEstimate(paidAt, amountMinor, new Date('2026-11-11T10:00:00Z'));

    expect(afterTenDays).toEqual({
      amountMinor: 999,
      refundMinor: 666,
      usedDays: 10,
      policy: 'PRORATED',
      eligible: true,
    });
  });

  it('Given a payment at or beyond 30 days of usage, When evaluated, Then refund is 0 and window is expired', () => {
    const atDay30 = calculateRefundEstimate(paidAt, amountMinor, new Date('2026-12-01T10:00:00Z'));
    expect(atDay30).toEqual({
      amountMinor: 999,
      refundMinor: 0,
      usedDays: 30,
      policy: 'EXPIRED_WINDOW',
      eligible: false,
    });

    const atDay31 = calculateRefundEstimate(paidAt, amountMinor, new Date('2026-12-02T10:00:00Z'));
    expect(atDay31?.eligible).toBe(false);
    expect(atDay31?.refundMinor).toBe(0);
  });
});
