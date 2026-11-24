import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminPlansTabComponent, type TierLimitsUpdateEvent } from './admin-plans-tab.component';

describe('AdminPlansTabComponent', () => {
  let fixture: ComponentFixture<AdminPlansTabComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminPlansTabComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminPlansTabComponent);
    fixture.detectChanges();
  });

  it('Given the 3 plan tiers, When rendered, Then editable quota inputs and save buttons are enabled', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Plan Básico');
    expect(text).toContain('Plan Pro');
    expect(text).toContain('Plan Ultra');

    const inputs = Array.from(
      fixture.nativeElement.querySelectorAll('input.limit-input'),
    ) as HTMLInputElement[];
    expect(inputs).toHaveLength(9);
    inputs.forEach((input) => expect(input.disabled).toBe(false));

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('.tier-card-footer button'),
    ) as HTMLButtonElement[];
    expect(buttons).toHaveLength(3);
    buttons.forEach((btn) => expect(btn.disabled).toBe(false));
  });

  it('Given updated BASICO limits, When Guardar límites is clicked, Then limitsUpdated emits structured payload', () => {
    const emitted: TierLimitsUpdateEvent[] = [];
    fixture.componentInstance.limitsUpdated.subscribe((ev) => emitted.push(ev));

    const profilesInput = fixture.nativeElement.querySelector('#max-profiles-BASICO') as HTMLInputElement;
    const linksInput = fixture.nativeElement.querySelector('#max-links-BASICO') as HTMLInputElement;
    const customInput = fixture.nativeElement.querySelector('#max-custom-templates-BASICO') as HTMLInputElement;
    profilesInput.value = '2';
    profilesInput.dispatchEvent(new Event('input'));
    linksInput.value = '8';
    linksInput.dispatchEvent(new Event('input'));
    customInput.value = '1';
    customInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const saveBtn = fixture.nativeElement.querySelector(
      '[data-tier="BASICO"] .tier-card-footer button',
    ) as HTMLButtonElement;
    saveBtn.click();

    expect(emitted).toEqual([{ tier: 'BASICO', maxProfiles: 2, maxActiveLinks: 8, maxCustomTemplates: 1 }]);
  });

  it('Given invalid negative profile limit, When saving, Then validation alert shows and limitsUpdated is not emitted', () => {
    const emitSpy = vi.spyOn(fixture.componentInstance.limitsUpdated, 'emit');

    const profilesInput = fixture.nativeElement.querySelector('#max-profiles-PRO') as HTMLInputElement;
    profilesInput.value = '0';
    profilesInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const saveBtn = fixture.nativeElement.querySelector(
      '[data-tier="PRO"] .tier-card-footer button',
    ) as HTMLButtonElement;
    saveBtn.click();
    fixture.detectChanges();

    const alert = fixture.nativeElement.querySelector('[data-tier="PRO"] [role="alert"]');
    expect(alert?.textContent).toContain('entero >= 1');
    expect(emitSpy).not.toHaveBeenCalled();
  });

  it('Given PRO card showing -1, When rendered, Then helper text clarifies Ilimitados', () => {
    const proCardText = fixture.nativeElement.querySelector('[data-tier="PRO"]')?.textContent ?? '';
    expect(proCardText).toContain('Ilimitados');
  });
});
