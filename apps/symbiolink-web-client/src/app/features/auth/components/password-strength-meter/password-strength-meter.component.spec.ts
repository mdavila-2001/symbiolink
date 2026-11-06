import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  PasswordStrengthMeterComponent,
  passwordStrengthLevel,
} from './password-strength-meter.component';

async function render(password: string) {
  await TestBed.configureTestingModule({
    imports: [PasswordStrengthMeterComponent],
  }).compileComponents();
  const fixture = TestBed.createComponent(PasswordStrengthMeterComponent);
  fixture.componentRef.setInput('password', password);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

const MIN = 14;

describe('passwordStrengthLevel', () => {
  it.each([
    ['', 0],
    ['abc', 1],
    ['abcdEF1!xyzwa', 1],
    ['abcdefghijklmn', 1],
    ['abcdEFGHijklmn', 2],
    ['abcdEF12ijklmn', 3],
    ['abcdEF1!xyzwabcdefgh', 4],
  ])('Given "%s", When evaluated with a 14 character minimum, Then level is %i', (password, expected) => {
    expect(passwordStrengthLevel(password, MIN)).toBe(expected);
  });

  it('Given a 14 character password with a symbol, When evaluated, Then the symbol only counts after four extra characters', () => {
    expect(passwordStrengthLevel('abcdEF12ij!klm', MIN)).toBe(3);
    expect(passwordStrengthLevel('abcdEF12ij!klmnopq', MIN)).toBe(4);
  });
});

describe('PasswordStrengthMeterComponent', () => {
  it('Given an empty password, When rendered, Then the label is blank but its space is reserved', async () => {
    const root = await render('');

    expect(root.querySelector('[role="meter"]')?.getAttribute('aria-valuenow')).toBe('0');
    expect(root.querySelector('.meter__label')?.textContent?.trim()).toBe('');
  });

  it('Given a strong password, When rendered, Then the meter exposes level 4 and "Fuerte"', async () => {
    const root = await render('abcdEF1!xyzwabcdefgh');

    expect(root.querySelector('[role="meter"]')?.getAttribute('aria-valuenow')).toBe('4');
    expect(root.querySelector('.meter__label')?.textContent?.trim()).toBe('Fuerte');
  });

  it('Given a weak password, When rendered, Then the label is "Débil" and the meter has a text alternative', async () => {
    const root = await render('abc');

    expect(root.querySelector('.meter__label')?.textContent?.trim()).toBe('Débil');
    expect(root.querySelector('[role="meter"]')?.getAttribute('aria-valuetext')).toBe('Débil');
  });
});

