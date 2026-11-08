import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { DateInputComponent } from './date-input.component';

const TODAY = '2026-11-06';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [DateInputComponent] }).compileComponents();
  const fixture = TestBed.createComponent(DateInputComponent);
  fixture.componentRef.setInput('fieldId', 'birth');
  fixture.componentRef.setInput('label', 'Fecha de nacimiento');
  fixture.componentRef.setInput('today', TODAY);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const trigger = root.querySelector('button.control') as HTMLButtonElement;
  const dialog = root.querySelector('dialog') as HTMLDialogElement;
  return { fixture, root, trigger, dialog };
}

describe('DateInputComponent', () => {
  it('Given no value, When rendered, Then the trigger shows the placeholder and is collapsed', async () => {
    const { trigger } = await render();

    expect(trigger.textContent).toContain('Selecciona una fecha');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('Given value 1990-07-15, When rendered, Then the trigger shows it in long Spanish form', async () => {
    const { trigger } = await render({ value: '1990-07-15' });

    expect(trigger.textContent).toContain('15 de julio de 1990');
  });

  it('Given the trigger is clicked, When the picker opens, Then the dialog is open and the trigger expanded', async () => {
    const { fixture, trigger, dialog } = await render();

    trigger.click();
    fixture.detectChanges();

    expect(dialog.hasAttribute('open')).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });

  it('Given an open picker, When a day is chosen, Then value() updates and the picker closes', async () => {
    const { fixture, root, trigger, dialog } = await render();
    trigger.click();
    fixture.detectChanges();

    root.querySelector<HTMLButtonElement>('button[data-iso="2026-11-03"]')?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.value()).toBe('2026-11-03');
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });

  it('Given an error, When rendered, Then the trigger is invalid and points to the message', async () => {
    const { root, trigger } = await render({ error: 'Debes ser mayor de edad' });

    expect(trigger.getAttribute('aria-invalid')).toBe('true');
    expect(trigger.getAttribute('aria-describedby')).toBe('birth-error');
    expect(root.querySelector('#birth-error')?.textContent).toContain('Debes ser mayor de edad');
  });

  it('Given disabled, When the trigger is clicked, Then the dialog does not open', async () => {
    const { fixture, trigger, dialog } = await render({ disabled: true });

    trigger.click();
    fixture.detectChanges();

    expect(trigger.disabled).toBe(true);
    expect(dialog.hasAttribute('open')).toBe(false);
  });
});
