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

  it('Given isOpen is true for active PRO without refundEstimate, When rendered and cancel is confirmed, Then cancelSubscriptionRequested emits and refund action is absent', () => {
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('currentPlan', 'PRO');
    fixture.componentRef.setInput('isCancelAtPeriodEnd', false);
    fixture.componentRef.setInput('refundEstimate', undefined);
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain('Plan PRO');
    expect(dialog.textContent).toContain('No se encontró un cobro pagado reciente elegible para reembolso');

    const buttons = Array.from<HTMLButtonElement>(dialog.querySelectorAll('button'));
    const cancelBtn = buttons.find((b) => b.textContent?.includes('Cancelar suscripción a fin de ciclo'));
    const refundBtn = buttons.find((b) => b.textContent?.includes('Solicitar devolución'));

    expect(cancelBtn?.disabled).toBe(false);
    expect(refundBtn).toBeUndefined();

    const cancelSpy = vi.fn();
    component.cancelSubscriptionRequested.subscribe(cancelSpy);

    cancelBtn?.click();
    fixture.detectChanges();
    const confirmCancelBtn = Array.from<HTMLButtonElement>(dialog.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirmar cancelación'),
    );
    expect(confirmCancelBtn).toBeDefined();
    confirmCancelBtn?.click();

    expect(cancelSpy).toHaveBeenCalledTimes(1);
  });

  it('Given BASICO or already scheduled cancellation, When rendered, Then cancel button is hidden', () => {
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('currentPlan', 'BASICO');
    fixture.detectChanges();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]');
    expect(dialog.textContent).toContain('Plan Básico es gratuito');
    expect(dialog.textContent).not.toContain('Cancelar suscripción a fin de ciclo');

    fixture.componentRef.setInput('currentPlan', 'PRO');
    fixture.componentRef.setInput('isCancelAtPeriodEnd', true);
    fixture.componentRef.setInput('currentPeriodEnd', '2026-12-15T00:00:00Z');
    fixture.detectChanges();

    expect(dialog.textContent).toContain('Cancelación programada');
    expect(dialog.textContent).toContain('Tu plan termina el 2026-12-15');
    expect(dialog.textContent).not.toContain('Cancelar suscripción a fin de ciclo');
  });

  it('Given a valid refundEstimate from paidAt, When rendered and confirmed, Then it formats the estimate and emits refundRequested', () => {
    fixture.componentRef.setInput('isOpen', true);
    fixture.componentRef.setInput('currentPlan', 'PRO');
    fixture.componentRef.setInput('currentPeriodEnd', '2026-12-01T12:00:00Z');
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
    expect(dialog.textContent).toContain('10 día(s) desde el pago confirmado');
    expect(dialog.textContent).toContain('$6.66 USD');
    expect(dialog.textContent).toContain('Prorrateo (30 días)');

    const refundSpy = vi.fn();
    component.refundRequested.subscribe(refundSpy);

    const refundBtn = Array.from<HTMLButtonElement>(dialog.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Solicitar devolución'),
    );
    refundBtn?.click();
    fixture.detectChanges();
    const confirmRefundBtn = Array.from<HTMLButtonElement>(dialog.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirmar devolución'),
    );
    confirmRefundBtn?.click();

    expect(refundSpy).toHaveBeenCalledTimes(1);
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
