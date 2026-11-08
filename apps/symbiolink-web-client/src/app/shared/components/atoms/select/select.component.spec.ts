import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SelectOption } from '../atoms.model';
import { SelectComponent } from './select.component';

const OPTIONS: readonly SelectOption[] = [
  { value: 'basic', label: 'Básico' },
  { value: 'pro', label: 'Pro' },
  { value: 'team', label: 'Equipo', disabled: true },
];

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [SelectComponent] }).compileComponents();
  const fixture = TestBed.createComponent(SelectComponent);
  fixture.componentRef.setInput('fieldId', 'plan');
  fixture.componentRef.setInput('label', 'Plan');
  fixture.componentRef.setInput('options', OPTIONS);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const select = (fixture.nativeElement as HTMLElement).querySelector('select');
  if (!(select instanceof HTMLSelectElement)) {
    throw new Error('app-select did not render a <select>');
  }
  return { fixture, select };
}

describe('SelectComponent', () => {
  it('Given value "pro", When rendered, Then that option is selected', async () => {
    const { select } = await render({ value: 'pro' });

    expect(select.value).toBe('pro');
  });

  it('Given no value, When rendered, Then the placeholder is selected, disabled and marks the select as empty', async () => {
    const { select } = await render();

    const placeholder = select.options[0];
    expect(placeholder.selected).toBe(true);
    expect(placeholder.disabled).toBe(true);
    expect(select.getAttribute('data-empty')).toBe('true');
  });

  it('Given the user picks "basic", When change fires, Then value() is "basic"', async () => {
    const { fixture, select } = await render();

    select.value = 'basic';
    select.dispatchEvent(new Event('change'));

    expect(fixture.componentInstance.value()).toBe('basic');
  });

  it('Given an option with disabled, When rendered, Then that option is disabled', async () => {
    const { select } = await render();

    expect(Array.from(select.options).find((o) => o.value === 'team')?.disabled).toBe(true);
  });

  it('Given an error, When rendered, Then the select is invalid and points to the message', async () => {
    const { select } = await render({ error: 'Elige un plan' });

    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(select.getAttribute('aria-describedby')).toBe('plan-error');
  });

  it('Given disabled, When rendered, Then the select is disabled', async () => {
    const { select } = await render({ disabled: true });

    expect(select.disabled).toBe(true);
  });
});
