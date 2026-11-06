import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { LoginCredentialsCommand } from '../../../../core/models/bio-link.model';
import { LoginFormComponent } from './login-form.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [LoginFormComponent] }).compileComponents();
  const fixture = TestBed.createComponent(LoginFormComponent);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const emitted: LoginCredentialsCommand[] = [];
  fixture.componentInstance.loginSubmitted.subscribe((command) => emitted.push(command));
  const type = (id: string, value: string): void => {
    const input = root.querySelector(`#${id}`) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const submitButton = (): HTMLButtonElement => root.querySelector('button[type="submit"]') as HTMLButtonElement;
  const submit = (): Event => {
    const event = new Event('submit', { cancelable: true });
    (root.querySelector('form') as HTMLFormElement).dispatchEvent(event);
    return event;
  };
  return { fixture, root, emitted, type, submitButton, submit };
}

describe('LoginFormComponent', () => {
  it('Given empty fields, When rendered, Then the submit button is disabled', async () => {
    const { submitButton } = await render();

    expect(submitButton().disabled).toBe(true);
  });

  it('Given a valid email and a password, When the form is submitted, Then loginSubmitted emits the trimmed credentials', async () => {
    const { type, submit, emitted } = await render();
    type('login-email', ' ana@example.com ');
    type('login-password', 'secreta');

    submit();

    expect(emitted).toEqual([{ email: 'ana@example.com', password: 'secreta' }]);
  });

  it('Given an email without @, When the form is submitted, Then nothing is emitted and the button stays disabled', async () => {
    const { type, submit, emitted, submitButton } = await render();
    type('login-email', 'sin-arroba');
    type('login-password', 'secreta');

    submit();

    expect(emitted).toHaveLength(0);
    expect(submitButton().disabled).toBe(true);
  });

  it('Given the form, When it is submitted, Then the native submit is prevented', async () => {
    const { submit } = await render();

    expect(submit().defaultPrevented).toBe(true);
  });

  it('Given state loading, When rendered, Then the submit button is busy and a submit emits nothing', async () => {
    const { type, submit, emitted, submitButton } = await render({ state: 'loading' });
    type('login-email', 'ana@example.com');
    type('login-password', 'secreta');

    submit();

    expect(submitButton().getAttribute('aria-busy')).toBe('true');
    expect(emitted).toHaveLength(0);
  });

  it('Given state disabled, When rendered, Then the submit button is disabled', async () => {
    const { submitButton } = await render({ state: 'disabled' });

    expect(submitButton().disabled).toBe(true);
  });

  it('Given the secondary action, When pressed, Then switchToRegisterRequested emits', async () => {
    const { fixture, root } = await render();
    let emitted = 0;
    fixture.componentInstance.switchToRegisterRequested.subscribe(() => (emitted += 1));

    (root.querySelector('app-form-actions button:not([type="submit"])') as HTMLButtonElement).click();

    expect(emitted).toBe(1);
  });

  it('Given the form, When rendered, Then both fields carry labels and the panel has its title', async () => {
    const { root } = await render();

    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Iniciar sesión en el estudio');
    expect(root.querySelector('label[for="login-email"]')).not.toBeNull();
    expect(root.querySelector('label[for="login-password"]')).not.toBeNull();
  });
});
