import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SubscriptionLifecycleModalComponent } from './subscription-lifecycle-modal.component';

describe('SubscriptionLifecycleModalComponent', () => {
  let fixture: ComponentFixture<SubscriptionLifecycleModalComponent>;
  let component: SubscriptionLifecycleModalComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SubscriptionLifecycleModalComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(SubscriptionLifecycleModalComponent);
    component = fixture.componentInstance;
  });

  it('Given isOpen is false, When rendered, Then dialog is not in DOM', () => {
    fixture.componentRef.setInput('isOpen', false);
    fixture.componentRef.setInput('currentPlan', 'PRO');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
  });

  it('Given isOpen is true without paidAt refundEstimate, When rendered, Then it displays policy notes and keeps pending backend actions disabled', () => {
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('currentPlan', 'PRO');
    fixture.componentRef.setInput('refundEstimate', undefined);
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain('Plan PRO');
    expect(dialog.textContent).toContain('no asume currentPeriodStart como fecha de pago');

    const buttons = Array.from<HTMLButtonElement>(dialog.querySelectorAll('button'));
    const cancelBtn = buttons.find((b) => b.textContent?.includes('Cancelar suscripción a fin de ciclo'));
    const refundBtn = buttons.find((b) => b.textContent?.includes('Solicitar devolución'));

    expect(cancelBtn?.disabled).toBe(true);
    expect(refundBtn?.disabled).toBe(true);
  });

  it('Given a valid refundEstimate from paidAt, When rendered, Then it shows the informative estimate clearly without executing a refund', () => {
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('currentPlan', 'PRO');
    fixture.componentRef.setInput('currentPeriodEnd', '2026-12-01');
    fixture.componentRef.setInput('refundEstimate', {
      amountMinor: 999,
      refundMinor: 666,
      usedDays: 10,
      policy: 'PRORATED',
      eligible: true,
    });
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialog.textContent).toContain('Fin del ciclo actual: 2026-12-01');
    expect(dialog.textContent).toContain('$9.99 USD');
    expect(dialog.textContent).toContain('10 día(s) desde paidAt');
    expect(dialog.textContent).toContain('$6.66 USD');
    expect(dialog.textContent).toContain('Prorrateo (30 días)');
  });

  it('Given Escape key or close button, When triggered, Then closed output emits', () => {
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('currentPlan', 'PRO');
    fixture.detectChanges();

    const spy = vi.fn();
    component.closed.subscribe(spy);

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]');
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
