import { describe, expect, it } from 'vitest';
import { toUserProfileSummary, type ProfileDto } from './profile-api.model';
import { monthlyPriceLabel, quotaLimitLabel, toAccountQuotaSummary, UNLIMITED_QUOTA, type AccountPlanDto } from './plan.model';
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
