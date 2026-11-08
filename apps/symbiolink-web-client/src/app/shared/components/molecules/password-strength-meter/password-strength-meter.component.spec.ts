import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PasswordStrengthMeterComponent } from './password-strength-meter.component';

async function render(inputs: Record<string, unknown>): Promise<HTMLElement> {
  await TestBed.configureTestingModule({
    imports: [PasswordStrengthMeterComponent],
  }).compileComponents();
  const fixture = TestBed.createComponent(PasswordStrengthMeterComponent);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

function filledBars(root: HTMLElement): number {
  return root.querySelectorAll('.meter__bar--filled').length;
}

describe('PasswordStrengthMeterComponent', () => {
  it('Given an empty password, When rendered, Then aria-valuenow is 0 and no bar is filled', async () => {
    const root = await render({ password: '' });

    expect(root.querySelector('[role="meter"]')?.getAttribute('aria-valuenow')).toBe('0');
    expect(filledBars(root)).toBe(0);
  });

  it('Given a 5-char password, When rendered, Then level 1 and the text says Débil', async () => {
    const root = await render({ password: 'corta' });
    const meter = root.querySelector('[role="meter"]');

    expect(meter?.getAttribute('aria-valuenow')).toBe('1');
    expect(meter?.getAttribute('aria-valuetext')).toBe('Débil');
  });

  it('Given a strong passphrase, When rendered, Then level 4 with four filled bars', async () => {
    const root = await render({ password: 'Minusculas1-YMayusculas' });

    expect(root.querySelector('[role="meter"]')?.getAttribute('aria-valuenow')).toBe('4');
    expect(filledBars(root)).toBe(4);
  });

  it('Given any level, When rendered, Then role meter exposes min 0 and max 4', async () => {
    const meter = (await render({ password: 'x' })).querySelector('[role="meter"]');

    expect(meter?.getAttribute('aria-valuemin')).toBe('0');
    expect(meter?.getAttribute('aria-valuemax')).toBe('4');
  });

  it('Given minLength 8 and an 8-char mixed password, When rendered, Then the level is above 1', async () => {
    const root = await render({ password: 'Abcdef12', minLength: 8 });

    expect(
      Number(root.querySelector('[role="meter"]')?.getAttribute('aria-valuenow')),
    ).toBeGreaterThan(1);
  });
});
