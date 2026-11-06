import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PlanCode, QuotaLockContext } from '../../../../core/models/view-state.model';
import { QuotaUpgradeModalComponent } from './quota-upgrade-modal.component';

describe('QuotaUpgradeModalComponent', () => {
  const dummyQuota: QuotaLockContext = {
    reason: 'LINK_LIMIT_REACHED',
    title: 'Límite de enlaces alcanzado',
    currentPlan: 'BASICO',
    detail: 'Has alcanzado el límite máximo de 5 enlaces en el plan básico.',
    currentUsageLabel: '5 de 5 enlaces utilizados',
    proBenefitLabel: 'El plan Pro incluye enlaces ilimitados y personalización avanzada.',
  };

  async function renderComponent(quota: QuotaLockContext): Promise<{
    element: HTMLElement;
    fixture: ComponentFixture<QuotaUpgradeModalComponent>;
  }> {
    await TestBed.configureTestingModule({
      imports: [QuotaUpgradeModalComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(QuotaUpgradeModalComponent);
    fixture.componentRef.setInput('quotaContext', quota);
    fixture.detectChanges();

    return { element: fixture.nativeElement as HTMLElement, fixture };
  }

  it('Given QuotaLockContext, When rendered, Then displays restriction details', async () => {
    const { element } = await renderComponent(dummyQuota);

    expect(element.querySelector('.quota-title')?.textContent?.trim()).toBe('Límite de enlaces alcanzado');
    expect(element.querySelector('.sl-panel-header')?.textContent).toContain('Plan actual: BASICO');
    expect(element.querySelector('.quota-detail')?.textContent?.trim()).toBe(
      'Has alcanzado el límite máximo de 5 enlaces en el plan básico.',
    );
    expect(element.querySelector('.quota-usage-label')?.textContent).toContain('5 de 5 enlaces utilizados');
    expect(element.querySelector('.quota-benefit-label')?.textContent).toContain('El plan Pro incluye enlaces ilimitados');
  });

  it('Given upgrade button clicked, When clicked, Then emits upgradeRequested with PRO', async () => {
    const { element, fixture } = await renderComponent(dummyQuota);

    let emittedPlan: PlanCode | null = null;
    fixture.componentInstance.upgradeRequested.subscribe((plan) => {
      emittedPlan = plan;
    });

    const upgradeBtn = element.querySelector('button.sl-btn-primary') as HTMLButtonElement;
    upgradeBtn.click();

    expect(emittedPlan).toBe('PRO');
  });

  it('Given dismiss button clicked, When clicked, Then emits dismissed event', async () => {
    const { element, fixture } = await renderComponent(dummyQuota);

    let dismissed = false;
    fixture.componentInstance.dismissed.subscribe(() => {
      dismissed = true;
    });

    const dismissBtn = element.querySelector('button.sl-btn-secondary') as HTMLButtonElement;
    dismissBtn.click();

    expect(dismissed).toBe(true);
  });
});
