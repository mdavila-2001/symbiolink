import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  PlanCode,
  PRO_PLAN_UPGRADE_LABEL,
  QuotaLockContext,
  UPGRADE_TARGET_PLAN,
} from '../../../../core/models/view-state.model';
import { QuotaUpgradeModalComponent } from './quota-upgrade-modal.component';

const QUOTA: QuotaLockContext = {
  reason: 'LINK_LIMIT_REACHED',
  title: 'Límite de enlaces alcanzado',
  currentPlan: 'BASICO',
  detail: 'Has alcanzado el límite máximo de 5 enlaces en el plan básico.',
  currentUsageLabel: '5 de 5 enlaces utilizados',
  proBenefitLabel: 'El plan Pro incluye enlaces ilimitados y personalización avanzada.',
};

async function render() {
  await TestBed.configureTestingModule({ imports: [QuotaUpgradeModalComponent] }).compileComponents();
  const fixture = TestBed.createComponent(QuotaUpgradeModalComponent);
  fixture.componentRef.setInput('quotaContext', QUOTA);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const [upgrade, dismiss] = Array.from(root.querySelectorAll('button'));
  return { fixture, root, upgrade, dismiss };
}

describe('QuotaUpgradeModalComponent', () => {
  it('Given a lock context, When rendered, Then the restriction details are shown', async () => {
    const { root } = await render();

    expect(root.querySelector('h2')?.textContent?.trim()).toBe(QUOTA.title);
    expect(root.textContent).toContain(QUOTA.detail);
    expect(root.textContent).toContain(`Uso registrado: ${QUOTA.currentUsageLabel}`);
    expect(root.textContent).toContain(QUOTA.proBenefitLabel);
    expect(root.querySelector('app-chip')?.textContent?.trim()).toBe('Plan BASICO');
  });

  it('Given the notice, When rendered, Then the host is a named region instead of a fake dialog', async () => {
    const { root } = await render();

    expect(root.getAttribute('role')).toBe('region');
    expect(root.getAttribute('aria-label')).toBe(QUOTA.title);
    expect(root.querySelector('[role="dialog"]')).toBeNull();
  });

  it('Given the upgrade button, When rendered, Then it carries the shared pro upgrade label', async () => {
    const { upgrade } = await render();

    expect(upgrade.textContent?.trim()).toBe(PRO_PLAN_UPGRADE_LABEL);
  });

  it('Given the upgrade button, When clicked, Then upgradeRequested emits the target plan', async () => {
    const { fixture, upgrade } = await render();
    let emitted: PlanCode | undefined;
    fixture.componentInstance.upgradeRequested.subscribe((plan) => (emitted = plan));

    upgrade.click();

    expect(emitted).toBe(UPGRADE_TARGET_PLAN);
  });

  it('Given the dismiss button, When clicked, Then dismissed emits once', async () => {
    const { fixture, dismiss } = await render();
    let emitted = 0;
    fixture.componentInstance.dismissed.subscribe(() => (emitted += 1));

    dismiss.click();

    expect(emitted).toBe(1);
  });
});
