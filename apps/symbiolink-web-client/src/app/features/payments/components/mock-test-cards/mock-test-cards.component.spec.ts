import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { SIMULATED_TEST_CARDS } from '../../../../core/models/payment-api.model';
import { MockTestCardsComponent } from './mock-test-cards.component';

describe('MockTestCardsComponent', () => {
  it('Given test presets, When preset or clear clicked, Then semantic outputs emit', () => {
    TestBed.configureTestingModule({ imports: [MockTestCardsComponent] });
    const fixture = TestBed.createComponent(MockTestCardsComponent);
    fixture.componentRef.setInput('cards', SIMULATED_TEST_CARDS);
    fixture.detectChanges();

    const presetSpy = vi.spyOn(fixture.componentInstance.presetSelected, 'emit');
    const clearSpy = vi.spyOn(fixture.componentInstance.clearRequested, 'emit');
    const root = fixture.nativeElement as HTMLElement;

    const approvedBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Usar aprobada'),
    ) as HTMLButtonElement | undefined;
    approvedBtn?.click();
    (root.querySelector('button.test-cards__clear') as HTMLButtonElement | null)?.click();

    expect(presetSpy).toHaveBeenCalledWith(SIMULATED_TEST_CARDS[0]);
    expect(clearSpy).toHaveBeenCalledTimes(1);
  });
});
