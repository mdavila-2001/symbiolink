import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PlanCode, QuotaLockContext } from '../../../../core/models/view-state.model';
import { QuotaUpgradeModalComponent } from './quota-upgrade-modal.component';

const CONTEXT: QuotaLockContext = {
  reason: 'LINK_LIMIT_REACHED',
  currentPlan: 'BASICO',
  title: 'Límite de 5 enlaces alcanzado',
  detail: 'Has alcanzado el tope del Plan Básico.',
  currentUsageLabel: '5 de 5 enlaces activos',
  proBenefitLabel: 'El Plan Pro publica sin límite.',
};

async function render() {
  await TestBed.configureTestingModule({
    imports: [QuotaUpgradeModalComponent],
  }).compileComponents();
  const fixture = TestBed.createComponent(QuotaUpgradeModalComponent);
  fixture.componentRef.setInput('quotaContext', CONTEXT);
  const upgrades: PlanCode[] = [];
  const dismissals: true[] = [];
  fixture.componentInstance.upgradeRequested.subscribe((plan) => upgrades.push(plan));
  fixture.componentInstance.dismissed.subscribe(() => dismissals.push(true));
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  return { root, buttons: Array.from(root.querySelectorAll('button')), upgrades, dismissals };
}

describe('QuotaUpgradeModalComponent', () => {
  it('Given a context, When rendered, Then title, detail, usage and benefit show', async () => {
    const { root } = await render();
    const text = root.textContent ?? '';

    expect(root.querySelector('h2')?.textContent?.trim()).toBe(CONTEXT.title);
    expect(text).toContain(CONTEXT.detail);
    expect(text).toContain('Uso registrado: 5 de 5 enlaces activos');
    expect(text).toContain(CONTEXT.proBenefitLabel);
    expect(root.querySelector('app-badge')?.textContent?.trim()).toBe('Plan BASICO');
  });

  it('Given the upgrade button, When pressed, Then upgradeRequested emits PRO', async () => {
    const { buttons, upgrades } = await render();
    buttons[0].click();

    expect(buttons[0].textContent).toContain('$9.99 / mes');
    expect(upgrades).toEqual(['PRO']);
  });

  it('Given the dismiss button, When pressed, Then dismissed emits', async () => {
    const { buttons, dismissals } = await render();
    buttons[2].click();

    expect(dismissals).toHaveLength(1);
  });

  it('Given the panel, When rendered, Then it is an inline warning without role dialog', async () => {
    const { root } = await render();

    expect(root.querySelector('.panel--warning')).not.toBeNull();
    expect(root.querySelector('[role="dialog"]')).toBeNull();
  });

  it('Given a PRO user hitting a quota limit, When rendered, Then only Plan Ultra upgrade is offered', async () => {
    await TestBed.configureTestingModule({
      imports: [QuotaUpgradeModalComponent],
    }).compileComponents();
    const fixture = TestBed.createComponent(QuotaUpgradeModalComponent);
    fixture.componentRef.setInput('quotaContext', { ...CONTEXT, currentPlan: 'PRO' });
    const upgrades: PlanCode[] = [];
    fixture.componentInstance.upgradeRequested.subscribe((plan) => upgrades.push(plan));
    fixture.detectChanges();

    const buttons = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('button'));
    expect(buttons).toHaveLength(2);
    expect(buttons[0].textContent).toContain('Plan Ultra');
    buttons[0].click();
    expect(upgrades).toEqual(['ULTRA']);
  });
});
