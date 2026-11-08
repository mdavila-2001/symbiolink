import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CheckboxComponent } from './checkbox.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [CheckboxComponent] }).compileComponents();
  const fixture = TestBed.createComponent(CheckboxComponent);
  fixture.componentRef.setInput('fieldId', 'terms');
  fixture.componentRef.setInput('label', 'Acepto los términos');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const input = root.querySelector('input');
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('app-checkbox did not render an <input>');
  }
  let toggles = 0;
  fixture.componentInstance.toggleRequested.subscribe(() => (toggles += 1));
  return { fixture, input, root, toggles: () => toggles };
}

describe('CheckboxComponent', () => {
  it('Given checked true, When rendered, Then the native checkbox is checked', async () => {
    const { input } = await render({ checked: true });

    expect(input.checked).toBe(true);
  });

  it('Given the user clicks, When change fires, Then toggleRequested emits once', async () => {
    const { input, toggles } = await render();

    input.click();

    expect(toggles()).toBe(1);
  });

  it('Given a parent that ignores toggleRequested, When the user clicks, Then the box stays unchecked', async () => {
    const { input } = await render({ checked: false });

    input.click();

    expect(input.checked).toBe(false);
  });

  it('Given disabled, When rendered, Then the native checkbox is disabled', async () => {
    const { input } = await render({ disabled: true });

    expect(input.disabled).toBe(true);
  });

  it('Given an error, When rendered, Then the checkbox is invalid and points to an alert', async () => {
    const { input, root } = await render({ error: 'Debes aceptar los términos' });

    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('terms-error');
    expect(root.querySelector('#terms-error')?.getAttribute('role')).toBe('alert');
  });

  it('Given a label, When rendered, Then a label for the checkbox reads it', async () => {
    const { root } = await render();

    const label = root.querySelector('label');
    expect(label?.getAttribute('for')).toBe('terms');
    expect(label?.textContent).toContain('Acepto los términos');
  });
});
