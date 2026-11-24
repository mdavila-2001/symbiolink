import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PlanCode } from '../../../../core/models/view-state.model';
import { PlanQuotaSummaryCardComponent } from './plan-quota-summary-card.component';

describe('PlanQuotaSummaryCardComponent', () => {
  it('Given a BASICO quota, When rendered, Then usage bars render and upgrade CTA emits PRO', () => {
    const fixture = TestBed.createComponent(PlanQuotaSummaryCardComponent);
    fixture.componentRef.setInput('quota', {
      planCode: 'BASICO',
      usedProfiles: 1,
      maxProfiles: 1,
      usedActiveLinks: 4,
      maxActiveLinks: 5,
      monthlyPriceLabel: '$0 / mes',
    });
    fixture.detectChanges();

    const plans: PlanCode[] = [];
    fixture.componentInstance.planChangeRequested.subscribe((plan) => plans.push(plan));

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('1 / 1');
    expect(el.textContent).toContain('4 / 5');

    const upgradeBtn = el.querySelector('button') as HTMLButtonElement | null;
    upgradeBtn?.click();
    expect(plans).toEqual(['PRO']);
  });

  it('Given a PRO quota with unlimited links, When rendered, Then manage subscription CTA emits event', () => {
    const fixture = TestBed.createComponent(PlanQuotaSummaryCardComponent);
    fixture.componentRef.setInput('quota', {
      planCode: 'PRO',
      usedProfiles: 2,
      maxProfiles: 3,
      usedActiveLinks: 12,
      maxActiveLinks: Number.POSITIVE_INFINITY,
      monthlyPriceLabel: '$9.99 / mes',
    });
    fixture.detectChanges();

    let managed = 0;
    fixture.componentInstance.manageSubscriptionRequested.subscribe(() => {
      managed += 1;
    });

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('12 / Ilimitado');

    const manageBtn = el.querySelector('button') as HTMLButtonElement | null;
    manageBtn?.click();
    expect(managed).toBe(1);
  });
});
