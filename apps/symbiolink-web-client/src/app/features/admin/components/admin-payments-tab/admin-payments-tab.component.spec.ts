import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BlockedCardDto, PaymentErrorLogDto } from '../../../../core/models/payment-api.model';
import { AdminPaymentsTabComponent, type UnblockCardSubmitEvent } from './admin-payments-tab.component';

const BLOCKED_CARD: BlockedCardDto = {
  id: 'card-1',
  cardLast4: '0002',
  cardBrand: 'VISA',
  status: 'BLOCKED',
  reasonCode: 'TEST_CARD_DECLINED',
  reasonMessage: 'Rejected test card',
  failedAttempts: 2,
  blockedAt: '2026-11-20T18:00:00Z',
  unblockedAt: null,
  unblockedByAdminId: null,
  unblockReason: null,
  updatedAt: '2026-11-20T18:05:00Z',
};

const ERROR_LOG: PaymentErrorLogDto = {
  id: 'log-1',
  paymentId: 'pay-12345678',
  accountId: 'acc-12345678',
  cardLast4: '0002',
  cardBrand: 'VISA',
  errorCode: 'ERR_PAYMENT_CARD_BLOCKED',
  errorMessage: 'Card blocked globally',
  createdAt: '2026-11-20T18:05:00Z',
};

describe('AdminPaymentsTabComponent', () => {
  let fixture: ComponentFixture<AdminPaymentsTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminPaymentsTabComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(AdminPaymentsTabComponent);
    fixture.componentRef.setInput('blockedCards', [BLOCKED_CARD]);
    fixture.componentRef.setInput('errorLogs', [ERROR_LOG]);
    fixture.detectChanges();
  });

  it('Given blocked card, When Desbloquear is confirmed with reason, Then unblockRequested emits', () => {
    const emitted: UnblockCardSubmitEvent[] = [];
    fixture.componentInstance.unblockRequested.subscribe((ev) => emitted.push(ev));

    const root = fixture.nativeElement as HTMLElement;
    const unblockBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Desbloquear'),
    );
    unblockBtn?.click();
    fixture.detectChanges();

    const reasonInput = root.querySelector('#unblock-reason-input') as HTMLInputElement;
    reasonInput.value = 'Identity verified';
    reasonInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const confirmBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Confirmar desbloqueo'),
    );
    confirmBtn?.click();

    expect(emitted).toEqual([{ cardId: 'card-1', reason: 'Identity verified' }]);
  });

  it('Given sub-tabs, When switching to Historial de errores, Then error logs table renders', () => {
    const root = fixture.nativeElement as HTMLElement;
    const tabs = root.querySelectorAll('[role="tab"]');
    (tabs[1] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(root.textContent).toContain('ERR_PAYMENT_CARD_BLOCKED');
    expect(root.textContent).toContain('VISA •••• 0002');
  });
});
