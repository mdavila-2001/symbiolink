import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PhoneValue } from '../atoms.model';
import { PhoneInputComponent } from './phone-input.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [PhoneInputComponent] }).compileComponents();
  const fixture = TestBed.createComponent(PhoneInputComponent);
  fixture.componentRef.setInput('fieldId', 'phone');
  fixture.componentRef.setInput('label', 'Celular');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  return {
    fixture,
    root,
    select: root.querySelector('select') as HTMLSelectElement,
    input: root.querySelector('input[type="tel"]') as HTMLInputElement,
    flag: root.querySelector('img') as HTMLImageElement,
    dial: (): string | undefined => root.querySelector('.phone__dial')?.textContent?.trim(),
    value: (): PhoneValue => fixture.componentInstance.value(),
  };
}

describe('PhoneInputComponent', () => {
  it('Given the default value, When rendered, Then Bolivia flag and +591 are shown', async () => {
    const { flag, dial } = await render();

    expect(flag.getAttribute('src')).toBe('assets/flags/bo.svg');
    expect(dial()).toBe('+591');
  });

  it('Given a number and the user picks Argentina, When change fires, Then country changes and the number is kept', async () => {
    const { fixture, select, dial, value } = await render({
      value: { iso2: 'BO', nationalNumber: '71234567' },
    });

    select.value = 'AR';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(value()).toEqual({ iso2: 'AR', nationalNumber: '71234567' });
    expect(dial()).toBe('+54');
  });

  it('Given the user types a formatted number, When input fires, Then only digits are kept', async () => {
    const { input, value } = await render();

    input.value = '7 123-4567';
    input.dispatchEvent(new Event('input'));

    expect(value().nationalNumber).toBe('71234567');
    expect(input.value).toBe('71234567');
  });

  it('Given digits typed, When a letter is typed, Then the field does not show the letter', async () => {
    const { input } = await render({ value: { iso2: 'BO', nationalNumber: '712' } });

    input.value = '712a';
    input.dispatchEvent(new Event('input'));

    expect(input.value).toBe('712');
  });

  it('Given an error, When rendered, Then the tel input is invalid and points to the message', async () => {
    const { input, root } = await render({ error: 'Número no válido' });

    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('phone-error');
    expect(root.querySelector('.phone')?.getAttribute('data-invalid')).toBe('true');
  });

  it('Given disabled, When rendered, Then both the select and the tel input are disabled', async () => {
    const { select, input } = await render({ disabled: true });

    expect(select.disabled).toBe(true);
    expect(input.disabled).toBe(true);
  });

  it('Given the country list, When rendered, Then it is sorted by Spanish name with the dial code shown', async () => {
    const { select } = await render();

    const labels = Array.from(select.options).map((option) => option.textContent?.trim() ?? '');
    expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b, 'es')));
    expect(labels.some((label) => label.startsWith('Bolivia') && label.includes('+591'))).toBe(
      true,
    );
  });

  it('Given countryLabel, When rendered, Then the select carries it as its accessible name', async () => {
    const { select } = await render({ countryLabel: 'Código de país' });

    expect(select.getAttribute('aria-label')).toBe('Código de país');
  });
});
