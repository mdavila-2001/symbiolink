import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TextInputComponent } from './text-input.component';

@Component({
  selector: 'app-text-input-trailing-host',
  standalone: true,
  imports: [TextInputComponent],
  template: `
    <app-text-input fieldId="pw" label="Contraseña">
      <button slot="trailing" type="button" data-test="trailing">Mostrar</button>
    </app-text-input>
  `,
})
class TrailingHostComponent {}

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [TextInputComponent] }).compileComponents();
  const fixture = TestBed.createComponent(TextInputComponent);
  fixture.componentRef.setInput('fieldId', 'email');
  fixture.componentRef.setInput('label', 'Correo');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const input = (fixture.nativeElement as HTMLElement).querySelector('input');
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('app-text-input did not render an <input>');
  }
  return { fixture, input, root: fixture.nativeElement as HTMLElement };
}

describe('TextInputComponent', () => {
  it('Given value "ana", When rendered, Then the native input shows it', async () => {
    const { input } = await render({ value: 'ana' });

    expect(input.value).toBe('ana');
  });

  it('Given the user types, When input fires, Then value() updates (two-way)', async () => {
    const { fixture, input } = await render();

    input.value = 'ana@x.io';
    input.dispatchEvent(new Event('input'));

    expect(fixture.componentInstance.value()).toBe('ana@x.io');
  });

  it('Given an error, When rendered, Then the input is invalid and points to the message', async () => {
    const { input, root } = await render({ error: 'Correo inválido' });

    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('email-error');
    expect(root.querySelector('#email-error')?.textContent).toContain('Correo inválido');
  });

  it('Given only a hint, When rendered, Then it describes the input and is not invalid', async () => {
    const { input } = await render({ hint: 'Usa tu correo' });

    expect(input.getAttribute('aria-describedby')).toBe('email-hint');
    expect(input.hasAttribute('aria-invalid')).toBe(false);
  });

  it('Given disabled, When rendered, Then the native input is disabled', async () => {
    const { input } = await render({ disabled: true });

    expect(input.disabled).toBe(true);
  });

  it('Given type password, When rendered, Then the native type is password', async () => {
    const { input } = await render({ type: 'password' });

    expect(input.type).toBe('password');
  });

  it('Given maxLength 30, When rendered, Then the maxlength attribute is 30', async () => {
    const { input } = await render({ maxLength: 30 });

    expect(input.getAttribute('maxlength')).toBe('30');
  });

  it('Given required, When rendered, Then the native input is required', async () => {
    const { input } = await render({ required: true });

    expect(input.required).toBe(true);
  });

  it('Given content marked slot=trailing, When rendered, Then it sits in the control row after the input', async () => {
    await TestBed.configureTestingModule({ imports: [TrailingHostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(TrailingHostComponent);
    fixture.detectChanges();
    const row = (fixture.nativeElement as HTMLElement).querySelector('.control-row');

    expect(row?.querySelector('input.control')).not.toBeNull();
    expect(row?.querySelector('[data-test="trailing"]')).not.toBeNull();
    expect(row?.lastElementChild?.getAttribute('data-test')).toBe('trailing');
  });
});
