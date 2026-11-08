import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { RadioOption } from '../atoms.model';
import { RadioGroupComponent } from './radio-group.component';

const OPTIONS: readonly RadioOption[] = [
  { value: 'basic', label: 'Básico' },
  { value: 'pro', label: 'Pro' },
  { value: 'team', label: 'Equipo', disabled: true },
];

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [RadioGroupComponent] }).compileComponents();
  const fixture = TestBed.createComponent(RadioGroupComponent);
  fixture.componentRef.setInput('fieldId', 'plan');
  fixture.componentRef.setInput('label', 'Plan');
  fixture.componentRef.setInput('options', OPTIONS);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const radios = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
  return { fixture, root, radios };
}

describe('RadioGroupComponent', () => {
  it('Given value "pro", When rendered, Then only that radio is checked and all share the group name', async () => {
    const { radios } = await render({ value: 'pro' });

    expect(radios.map((radio) => radio.checked)).toEqual([false, true, false]);
    expect(new Set(radios.map((radio) => radio.name))).toEqual(new Set(['plan']));
  });

  it('Given the user selects "basic", When change fires, Then value() is "basic"', async () => {
    const { fixture, radios } = await render();

    radios[0].click();

    expect(fixture.componentInstance.value()).toBe('basic');
  });

  it('Given an option with disabled, When rendered, Then that radio is disabled', async () => {
    const { radios } = await render();

    expect(radios[2].disabled).toBe(true);
  });

  it('Given an error, When rendered, Then the group is invalid and the alert describes it', async () => {
    const { root } = await render({ error: 'Elige un plan' });

    const group = root.querySelector('fieldset');
    expect(group?.getAttribute('aria-invalid')).toBe('true');
    expect(group?.getAttribute('aria-describedby')).toBe('plan-error');
    expect(root.querySelector('#plan-error')?.getAttribute('role')).toBe('alert');
  });

  it('Given only a hint, When rendered, Then it describes the group', async () => {
    const { root } = await render({ hint: 'Puedes cambiarlo luego' });

    expect(root.querySelector('fieldset')?.getAttribute('aria-describedby')).toBe('plan-hint');
  });

  it('Given disabled, When rendered, Then the fieldset is disabled', async () => {
    const { root } = await render({ disabled: true });

    expect(root.querySelector('fieldset')?.disabled).toBe(true);
  });

  it('Given a label, When rendered, Then the legend reads it', async () => {
    const { root } = await render();

    expect(root.querySelector('legend')?.textContent).toContain('Plan');
  });
});
