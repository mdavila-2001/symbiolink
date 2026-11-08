import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  describedByFor,
  errorIdFor,
  FieldShellComponent,
  hintIdFor,
} from './field-shell.component';

@Component({
  selector: 'app-field-shell-host',
  standalone: true,
  imports: [FieldShellComponent],
  template: `
    <app-field-shell
      fieldId="email"
      label="Correo"
      [hint]="hint"
      [error]="error"
      [required]="required"
    >
      <input id="email" />
    </app-field-shell>
  `,
})
class HostComponent {
  hint = '';
  error = '';
  required = false;
}

async function render(setup: Partial<HostComponent> = {}): Promise<HTMLElement> {
  await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
  const fixture = TestBed.createComponent(HostComponent);
  Object.assign(fixture.componentInstance, setup);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('FieldShellComponent', () => {
  it('Given fieldId and label, When rendered, Then a label points to the control', async () => {
    const label = (await render()).querySelector('label');

    expect(label?.getAttribute('for')).toBe('email');
    expect(label?.textContent).toContain('Correo');
  });

  it('Given a hint, When rendered, Then a paragraph with the hint id shows it', async () => {
    const hint = (await render({ hint: 'Usa tu correo' })).querySelector('#email-hint');

    expect(hint?.textContent).toContain('Usa tu correo');
  });

  it('Given an error and a hint, When rendered, Then only the alert is shown', async () => {
    const root = await render({ hint: 'Usa tu correo', error: 'Correo inválido' });

    const alert = root.querySelector('#email-error');
    expect(alert?.getAttribute('role')).toBe('alert');
    expect(alert?.textContent).toContain('Correo inválido');
    expect(root.querySelector('#email-hint')).toBeNull();
  });

  it('Given required, When rendered, Then a hidden asterisk follows the label', async () => {
    const star = (await render({ required: true })).querySelector('.field__required');

    expect(star?.getAttribute('aria-hidden')).toBe('true');
  });

  it('Given a projected control, When rendered, Then it sits inside the shell', async () => {
    const root = await render();

    expect(root.querySelector('app-field-shell input#email')).not.toBeNull();
  });
});

describe('field id helpers', () => {
  it('Given a fieldId, When ids are built, Then they follow the convention', () => {
    expect(hintIdFor('email')).toBe('email-hint');
    expect(errorIdFor('email')).toBe('email-error');
  });

  it.each([
    [{ fieldId: 'email', hint: '', error: '' }, undefined],
    [{ fieldId: 'email', hint: 'ayuda', error: '' }, 'email-hint'],
    [{ fieldId: 'email', hint: 'ayuda', error: 'mal' }, 'email-error'],
    [{ fieldId: 'email', hint: '', error: 'mal' }, 'email-error'],
  ])('Given %o, When describedByFor runs, Then it returns %s', (parts, expected) => {
    expect(describedByFor(parts)).toBe(expected);
  });
});
