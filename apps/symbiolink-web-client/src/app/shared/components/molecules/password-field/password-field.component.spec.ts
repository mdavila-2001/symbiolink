import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PasswordFieldComponent } from './password-field.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [PasswordFieldComponent] }).compileComponents();
  const fixture = TestBed.createComponent(PasswordFieldComponent);
  fixture.componentRef.setInput('fieldId', 'password');
  fixture.componentRef.setInput('label', 'Contraseña');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const input = root.querySelector('input') as HTMLInputElement;
  const toggle = root.querySelector('button') as HTMLButtonElement;
  return { fixture, root, input, toggle };
}

describe('PasswordFieldComponent', () => {
  it('Given the default state, When rendered, Then the password is masked', async () => {
    const { input, toggle } = await render();

    expect(input.type).toBe('password');
    expect(toggle.textContent?.trim()).toBe('Mostrar');
  });

  it('Given the toggle is pressed, When rerendered, Then the password is visible and the label flips', async () => {
    const { fixture, input, toggle } = await render();

    toggle.click();
    fixture.detectChanges();

    expect(input.type).toBe('text');
    expect(toggle.textContent?.trim()).toBe('Ocultar');
  });

  it('Given the toggle is pressed twice, When rerendered, Then the password is masked again', async () => {
    const { fixture, input, toggle } = await render();

    toggle.click();
    toggle.click();
    fixture.detectChanges();

    expect(input.type).toBe('password');
  });

  it('Given the user types, When input fires, Then value() updates (two-way)', async () => {
    const { fixture, input } = await render();

    input.value = 'S3creta!';
    input.dispatchEvent(new Event('input'));

    expect(fixture.componentInstance.value()).toBe('S3creta!');
  });

  it('Given the field label, When rendered, Then the toggle is named after the field and flips with the state', async () => {
    const { fixture, toggle } = await render();
    expect(toggle.getAttribute('aria-label')).toBe('Mostrar Contraseña');

    toggle.click();
    fixture.detectChanges();

    expect(toggle.getAttribute('aria-label')).toBe('Ocultar Contraseña');
  });

  it('Given a disabled field, When rendered, Then the toggle is disabled too', async () => {
    const { toggle } = await render({ disabled: true });

    expect(toggle.disabled).toBe(true);
  });

  it('Given an error, When rendered, Then the input is invalid', async () => {
    const { input } = await render({ error: 'Mínimo 14 caracteres' });

    expect(input.getAttribute('aria-invalid')).toBe('true');
  });
});
