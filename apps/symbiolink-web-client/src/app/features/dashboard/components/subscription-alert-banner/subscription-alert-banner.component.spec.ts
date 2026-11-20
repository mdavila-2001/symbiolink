import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SubscriptionAlertBannerComponent } from './subscription-alert-banner.component';

describe('SubscriptionAlertBannerComponent', () => {
  let fixture: ComponentFixture<SubscriptionAlertBannerComponent>;
  let component: SubscriptionAlertBannerComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubscriptionAlertBannerComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SubscriptionAlertBannerComponent);
    component = fixture.componentInstance;
  });

  it('Given an active subscription with no pastDue or cancellation, When rendered, Then nothing is shown', () => {
    fixture.componentRef.setInput('isPastDue', false);
    fixture.componentRef.setInput('isCancelAtPeriodEnd', false);
    fixture.detectChanges();

    const alertSection = fixture.nativeElement.querySelector('[role="status"]');
    expect(alertSection).toBeNull();
  });

  it('Given a PAST_DUE subscription without pastDueDaysRemaining, When rendered, Then it warns without inventing remaining days', () => {
    fixture.componentRef.setInput('isPastDue', true);
    fixture.componentRef.setInput('pastDueDaysRemaining', undefined);
    fixture.detectChanges();

    const alertSection = fixture.nativeElement.querySelector('[role="status"]');
    expect(alertSection).not.toBeNull();
    expect(alertSection.getAttribute('aria-live')).toBe('polite');
    expect(alertSection.textContent).toContain('Suscripción en periodo de gracia por impago');
    expect(alertSection.textContent).toContain('periodo de gracia de 7 días');
    expect(alertSection.textContent).not.toContain('Te quedan');
  });

  it('Given a PAST_DUE subscription with 4 remaining days, When rendered, Then it displays exact remaining days', () => {
    fixture.componentRef.setInput('isPastDue', true);
    fixture.componentRef.setInput('pastDueDaysRemaining', 4);
    fixture.detectChanges();

    const alertSection = fixture.nativeElement.querySelector('[role="status"]');
    expect(alertSection.textContent).toContain('Te quedan 4 días de gracia');
  });

  it('Given a subscription marked to cancel at period end, When rendered, Then it displays the period end date and emits manageSubscriptionRequested', () => {
    fixture.componentRef.setInput('isPastDue', false);
    fixture.componentRef.setInput('isCancelAtPeriodEnd', true);
    fixture.componentRef.setInput('currentPeriodEnd', '2026-12-15');
    fixture.detectChanges();

    const spy = vi.fn();
    component.manageSubscriptionRequested.subscribe(spy);

    const alertSection = fixture.nativeElement.querySelector('[role="status"]');
    expect(alertSection.textContent).toContain('Tu plan termina el 2026-12-15');

    const button = alertSection.querySelector('button');
    button.click();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('Given a PAST_DUE subscription, When "Renovar" is pressed, Then renewRequested emits and management stays available', () => {
    fixture.componentRef.setInput('isPastDue', true);
    fixture.detectChanges();
    const renew = vi.fn();
    const manage = vi.fn();
    component.renewRequested.subscribe(renew);
    component.manageSubscriptionRequested.subscribe(manage);

    const buttons: HTMLButtonElement[] = Array.from(fixture.nativeElement.querySelectorAll('button'));
    expect(buttons.map((button) => button.textContent?.trim())).toEqual(['Renovar', 'Gestionar suscripción']);
    buttons[0].click();

    expect(renew).toHaveBeenCalledTimes(1);
    expect(manage).not.toHaveBeenCalled();
  });

  it('Given only a cancellation at period end, When rendered, Then there is nothing to renew', () => {
    fixture.componentRef.setInput('isPastDue', false);
    fixture.componentRef.setInput('isCancelAtPeriodEnd', true);
    fixture.detectChanges();

    const labels = Array.from(fixture.nativeElement.querySelectorAll('button'), (button: Element) => button.textContent?.trim());
    expect(labels).toEqual(['Gestionar suscripción']);
  });

  it('Given both PAST_DUE and cancelAtPeriodEnd with ISO datetime, When rendered, Then both alerts appear and date is formatted to YYYY-MM-DD', () => {
    fixture.componentRef.setInput('isPastDue', true);
    fixture.componentRef.setInput('pastDueDaysRemaining', 3);
    fixture.componentRef.setInput('isCancelAtPeriodEnd', true);
    fixture.componentRef.setInput('currentPeriodEnd', '2026-12-15T23:59:59Z');
    fixture.detectChanges();

    const alertSection = fixture.nativeElement.querySelector('[role="status"]');
    expect(alertSection.textContent).toContain('Te quedan 3 días de gracia');
    expect(alertSection.textContent).toContain('Tu plan termina el 2026-12-15');
  });
});
