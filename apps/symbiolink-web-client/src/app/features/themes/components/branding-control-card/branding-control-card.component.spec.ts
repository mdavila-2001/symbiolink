import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { BrandingControlCardComponent } from './branding-control-card.component';

describe('BrandingControlCardComponent', () => {
  it('Given a BASICO plan, When rendered, Then upgrade CTA is visible and toggle emits inverted state', () => {
    const fixture = TestBed.createComponent(BrandingControlCardComponent);
    fixture.componentRef.setInput('hideBranding', false);
    fixture.componentRef.setInput('currentPlan', 'BASICO');
    fixture.detectChanges();

    const toggled: boolean[] = [];
    const upgraded: number[] = [];
    fixture.componentInstance.brandingToggleRequested.subscribe((v) => toggled.push(v));
    fixture.componentInstance.upgradeRequested.subscribe(() => upgraded.push(1));

    const el = fixture.nativeElement as HTMLElement;
    const switchBtn = el.querySelector('#themes-hide-branding') as HTMLButtonElement | null;
    expect(switchBtn).not.toBeNull();
    switchBtn?.click();
    expect(toggled).toEqual([true]);

    const upgradeBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Actualizar a PRO'),
    );
    expect(upgradeBtn).toBeDefined();
    upgradeBtn?.click();
    expect(upgraded).toHaveLength(1);
  });

  it('Given a PRO plan with hideBranding active, When rendered, Then upgrade CTA is hidden and toggle emits false', () => {
    const fixture = TestBed.createComponent(BrandingControlCardComponent);
    fixture.componentRef.setInput('hideBranding', true);
    fixture.componentRef.setInput('currentPlan', 'PRO');
    fixture.detectChanges();

    const toggled: boolean[] = [];
    fixture.componentInstance.brandingToggleRequested.subscribe((v) => toggled.push(v));

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).not.toContain('Actualizar a PRO');

    const switchBtn = el.querySelector('#themes-hide-branding') as HTMLButtonElement | null;
    switchBtn?.click();
    expect(toggled).toEqual([false]);
  });
});
