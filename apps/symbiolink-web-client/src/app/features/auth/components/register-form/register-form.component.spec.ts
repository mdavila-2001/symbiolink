import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { RegisterCredentialsCommand } from '../../../../core/models/bio-link.model';
import { RegisterFormComponent } from './register-form.component';

const VALID_PASSWORD = 'abcdEF12ijklmn';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [RegisterFormComponent] }).compileComponents();
  const fixture = TestBed.createComponent(RegisterFormComponent);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const emitted: RegisterCredentialsCommand[] = [];
  fixture.componentInstance.registerSubmitted.subscribe((command) => emitted.push(command));
  const type = (id: string, value: string): void => {
    const input = root.querySelector(`#${id}`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const fillValid = (): void => {
    type('reg-display-name', ' Ana Pérez ');
    type('reg-username', 'ana.perez');
    type('reg-email', 'ana@example.com');
    type('reg-password', VALID_PASSWORD);
  };
  const submitButton = (): HTMLButtonElement => root.querySelector('button[type="submit"]') as HTMLButtonElement;
  const submit = (): void => {
    (root.querySelector('form') as HTMLFormElement).dispatchEvent(new Event('submit', { cancelable: true }));
  };
  return { fixture, root, emitted, type, fillValid, submitButton, submit };
}

describe('RegisterFormComponent', () => {
  it('Given empty fields, When rendered, Then the submit button is disabled', async () => {
    const { submitButton } = await render();

    expect(submitButton().disabled).toBe(true);
  });

  it('Given all fields valid, When the form is submitted, Then registerSubmitted emits the trimmed command', async () => {
    const { fillValid, submit, emitted } = await render();
    fillValid();

    submit();

    expect(emitted).toEqual([
      { email: 'ana@example.com', password: VALID_PASSWORD, username: 'ana.perez', displayName: 'Ana Pérez' },
    ]);
  });

  it('Given a username that breaks the pattern, When typed, Then submit is disabled and the rule is shown as an alert', async () => {
    const { fillValid, type, submitButton, root } = await render();
    fillValid();

    type('reg-username', 'Bad Name');

    expect(submitButton().disabled).toBe(true);
    expect(root.querySelector('#reg-username-error')?.textContent).toContain('3 a 30 caracteres');
  });

  it.each([
    ['abcdEF12ijklm', true],
    ['abcdEF12ijklmn', false],
  ])('Given the password "%s", When the rest is valid, Then the submit button disabled state is %s', async (password, disabled) => {
    const { fillValid, type, submitButton } = await render();
    fillValid();

    type('reg-password', password);

    expect(submitButton().disabled).toBe(disabled);
  });

  it('Given a typed password, When rendered, Then the strength meter appears and the counter follows the length', async () => {
    const { type, root } = await render();
    expect(root.querySelector('app-password-strength-meter')).toBeNull();

    type('reg-password', 'abcde');

    expect(root.querySelector('app-password-strength-meter')).not.toBeNull();
    expect(root.querySelector('#reg-password-hint')?.textContent).toContain('5/14');
  });

  it('Given a username, When typed, Then the hint previews the public route and the button names it', async () => {
    const { type, root, submitButton } = await render();

    type('reg-username', 'ana');

    expect(root.querySelector('#reg-username-hint')?.textContent).toContain('symbiolink.io/ana');
    expect(submitButton().textContent).toContain('Crear cuenta y reclamar @ana');
  });

  it('Given state loading, When rendered, Then the submit button is busy and a submit emits nothing', async () => {
    const { fillValid, submit, emitted, submitButton } = await render({ state: 'loading' });
    fillValid();

    submit();

    expect(submitButton().getAttribute('aria-busy')).toBe('true');
    expect(emitted).toHaveLength(0);
  });

  it('Given the secondary action, When pressed, Then switchToLoginRequested emits', async () => {
    const { fixture, root } = await render();
    let emitted = 0;
    fixture.componentInstance.switchToLoginRequested.subscribe(() => (emitted += 1));

    (root.querySelector('app-form-actions button:not([type="submit"])') as HTMLButtonElement).click();

    expect(emitted).toBe(1);
  });
});
