import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { NumberInputComponent } from './number-input.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [NumberInputComponent] }).compileComponents();
  const fixture = TestBed.createComponent(NumberInputComponent);
  fixture.componentRef.setInput('fieldId', 'age');
  fixture.componentRef.setInput('label', 'Edad');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const input = (fixture.nativeElement as HTMLElement).querySelector('input');
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('app-number-input did not render an <input>');
  }
  return { fixture, input, root: fixture.nativeElement as HTMLElement };
}

describe('NumberInputComponent', () => {
  it('Given value 12, When rendered, Then the native input shows "12"', async () => {
    const { input } = await render({ value: 12 });

    expect(input.value).toBe('12');
  });

  it('Given no value, When rendered, Then the native input is empty', async () => {
    const { input } = await render();

    expect(input.value).toBe('');
  });

  it('Given the user types 7.5, When input fires, Then value() is 7.5', async () => {
    const { fixture, input } = await render();

    input.value = '7.5';
    input.dispatchEvent(new Event('input'));

    expect(fixture.componentInstance.value()).toBe(7.5);
  });

  it('Given the user clears the input, When input fires, Then value() is undefined', async () => {
    const { fixture, input } = await render({ value: 3 });

    input.value = '';
    input.dispatchEvent(new Event('input'));

    expect(fixture.componentInstance.value()).toBeUndefined();
  });

  it('Given min and max, When rendered, Then the attributes are set', async () => {
    const { input } = await render({ min: 0, max: 10 });

    expect(input.getAttribute('min')).toBe('0');
    expect(input.getAttribute('max')).toBe('10');
  });

  it.each([
    [0.5, 'decimal'],
    [1, 'numeric'],
  ])('Given step %s, When rendered, Then inputmode is %s', async (step, mode) => {
    const { input } = await render({ step });

    expect(input.getAttribute('inputmode')).toBe(mode);
  });

  it('Given an error, When rendered, Then the input is invalid and points to the message', async () => {
    const { input } = await render({ error: 'Debe ser mayor de edad' });

    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('age-error');
  });

  it('Given an unfinished number (NaN), When input fires, Then the typed text is not overwritten', async () => {
    const { fixture, input } = await render();
    const assigned = vi.fn();
    Object.defineProperty(input, 'valueAsNumber', { get: () => Number.NaN, configurable: true });
    Object.defineProperty(input, 'value', { get: () => '', set: assigned, configurable: true });

    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(fixture.componentInstance.value()).toBeUndefined();
    expect(assigned).not.toHaveBeenCalled();
  });
});
