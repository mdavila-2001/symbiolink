import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PasswordFieldComponent } from './password-field.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [PasswordFieldComponent] }).compileComponents();
  const fixture = TestBed.createComponent(PasswordFieldComponent);
  fixture.componentRef.setInput('fieldId', 'pw');
  fixture.componentRef.setInput('label', 'Contraseña');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const input = root.querySelector('input');
  const toggle = root.querySelector('button');
  if (!(input instanceof HTMLInputElement) || !(toggle instanceof HTMLButtonElement)) {
    throw new Error('app-password-field did not render an input and a toggle');
  }
  return { fixture, root, input, toggle };
}

describe('PasswordFieldComponent', () => {
  it('Given the defaults, When rendered, Then the input is a password and the toggle is not pressed', async () => {
    const { input, toggle } = await render();

    expect(input.type).toBe('password');
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(toggle.getAttribute('aria-label')).toBe('Mostrar contraseña');
  });

  it('Given the toggle, When clicked, Then the type is text, pressed is true and the label says hide', async () => {
    const { fixture, input, toggle } = await render();
    toggle.click();
    fixture.detectChanges();

    expect(input.type).toBe('text');
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.getAttribute('aria-label')).toBe('Ocultar contraseña');
  });

  it('Given a hint, When rendered, Then the input is described by the hint id', async () => {
    const { input } = await render({ hint: 'Mínimo 14 caracteres' });

    expect(input.getAttribute('aria-describedby')).toBe('pw-hint');
  });

  it('Given an error, When rendered, Then the input is invalid and described by the error id', async () => {
    const { input } = await render({ error: 'Muy corta' });

    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toBe('pw-error');
  });

  it('Given the user types, When input fires, Then value() updates', async () => {
    const { fixture, input } = await render();
    input.value = 'secreto';
    input.dispatchEvent(new Event('input'));

    expect(fixture.componentInstance.value()).toBe('secreto');
  });

  it('Given disabled, When rendered, Then both the input and the toggle are disabled', async () => {
    const { input, toggle } = await render({ disabled: true });

    expect(input.disabled).toBe(true);
    expect(toggle.disabled).toBe(true);
  });
});
