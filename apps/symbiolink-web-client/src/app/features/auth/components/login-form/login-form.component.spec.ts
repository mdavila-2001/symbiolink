import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { LoginCredentialsCommand } from '../../../../core/models/bio-link.model';
import { LoginFormComponent } from './login-form.component';

const EMAIL_SELECTOR = '#login-email';
const PASSWORD_SELECTOR = '#login-password';

function fill(root: HTMLElement, selector: string, value: string): void {
  const input = root.querySelector(selector);
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`No input found for ${selector}`);
  }
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [LoginFormComponent] }).compileComponents();
  const fixture = TestBed.createComponent(LoginFormComponent);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  const submitted: LoginCredentialsCommand[] = [];
  const switches: true[] = [];
  fixture.componentInstance.loginSubmitted.subscribe((command) => submitted.push(command));
  fixture.componentInstance.switchToRegisterRequested.subscribe(() => switches.push(true));
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const form = root.querySelector('form');
  if (!(form instanceof HTMLFormElement)) {
    throw new Error('app-login-form did not render a form');
  }
  const submit = (): void => {
    form.dispatchEvent(new Event('submit', { cancelable: true }));
  };
  return { fixture, root, submit, submitted, switches };
}

describe('LoginFormComponent', () => {
  it('Given valid credentials, When the form submits, Then loginSubmitted emits the trimmed email and the password', async () => {
    const { fixture, root, submit, submitted } = await render();
    fill(root, EMAIL_SELECTOR, '  ana@symbiolink.io ');
    fill(root, PASSWORD_SELECTOR, 'clave-segura-1');
    fixture.detectChanges();
    submit();

    expect(submitted).toEqual([{ email: 'ana@symbiolink.io', password: 'clave-segura-1' }]);
  });

  it('Given a short password, When submitted, Then nothing emits and the submit button is disabled', async () => {
    const { fixture, root, submit, submitted } = await render();
    fill(root, EMAIL_SELECTOR, 'ana@symbiolink.io');
    fill(root, PASSWORD_SELECTOR, 'corta');
    fixture.detectChanges();
    submit();

    expect(submitted).toHaveLength(0);
    expect(root.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
  });

  it('Given the secondary button, When pressed, Then switchToRegisterRequested emits', async () => {
    const { root, switches } = await render();
    const secondary = Array.from(root.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Crear nueva cuenta'),
    );
    secondary?.click();

    expect(switches).toHaveLength(1);
  });

  it('Given submitting, When rendered, Then the submit button is busy', async () => {
    const { root } = await render({ submitting: true });

    expect(root.querySelector('button[type="submit"]')?.getAttribute('aria-busy')).toBe('true');
  });

  it('Given the form, When rendered, Then it starts empty and uses the password field molecule', async () => {
    const { root } = await render();

    expect(root.querySelector<HTMLInputElement>(EMAIL_SELECTOR)?.value).toBe('');
    expect(root.querySelector('app-password-field')).not.toBeNull();
  });
});
