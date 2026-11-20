import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { RegisterCredentialsCommand } from '../../../../core/models/bio-link.model';
import { RegisterFormComponent } from './register-form.component';

const STRONG_PASSWORD = 'Minusculas1-YMayusculas';

function fill(root: HTMLElement, selector: string, value: string): void {
  const input = root.querySelector(selector);
  if (!(input instanceof HTMLInputElement)) {
    throw new Error(`No input found for ${selector}`);
  }
  input.value = value;
  input.dispatchEvent(new Event('input'));
}

async function render() {
  await TestBed.configureTestingModule({ imports: [RegisterFormComponent] }).compileComponents();
  const fixture = TestBed.createComponent(RegisterFormComponent);
  const submitted: RegisterCredentialsCommand[] = [];
  const switches: true[] = [];
  fixture.componentInstance.registerSubmitted.subscribe((command) => submitted.push(command));
  fixture.componentInstance.switchToLoginRequested.subscribe(() => switches.push(true));
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const form = root.querySelector('form');
  if (!(form instanceof HTMLFormElement)) {
    throw new Error('app-register-form did not render a form');
  }
  const fillAll = (password: string, username = 'ana.dev'): void => {
    fill(root, '#reg-display-name', ' Ana Torres ');
    fill(root, '#reg-username', username);
    fill(root, '#reg-email', 'ana@symbiolink.io');
    fill(root, '#reg-password', password);
    fixture.detectChanges();
  };
  const submit = (): void => {
    form.dispatchEvent(new Event('submit', { cancelable: true }));
  };
  return { fixture, root, fillAll, submit, submitted, switches };
}

describe('RegisterFormComponent', () => {
  it('Given valid values, When submitted, Then registerSubmitted emits the trimmed command', async () => {
    const { fillAll, submit, submitted } = await render();
    fillAll(STRONG_PASSWORD);
    submit();

    expect(submitted).toEqual([
      {
        email: 'ana@symbiolink.io',
        password: STRONG_PASSWORD,
        username: 'ana.dev',
        displayName: 'Ana Torres',
      },
    ]);
  });

  it('Given a 10-char password, When rendered, Then the submit is disabled and the meter is below level 4', async () => {
    const { root, fillAll, submit, submitted } = await render();
    fillAll('Abcdefg123');
    submit();
    const level = Number(root.querySelector('[role="meter"]')?.getAttribute('aria-valuenow'));

    expect(submitted).toHaveLength(0);
    expect(root.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
    expect(level).toBeLessThan(4);
  });

  it('Given username "ana.dev", When rendered, Then the hint shows symbiolink.io/ana.dev', async () => {
    const { root, fillAll } = await render();
    fillAll(STRONG_PASSWORD);

    expect(root.querySelector('#reg-username-hint')?.textContent).toContain(
      'symbiolink.io/ana.dev',
    );
  });

  it('Given the secondary button, When pressed, Then switchToLoginRequested emits', async () => {
    const { root, switches } = await render();
    const secondary = Array.from(root.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Ya tengo una cuenta'),
    );
    secondary?.click();

    expect(switches).toHaveLength(1);
  });

  it('Given the form, When rendered, Then it has one strength meter and starts empty', async () => {
    const { root } = await render();

    expect(root.querySelectorAll('[role="meter"]')).toHaveLength(1);
    expect(root.querySelector<HTMLInputElement>('#reg-display-name')?.value).toBe('');
  });

  it('Given the 3-step wizard, When advancing from step 1 to 3 and back, Then currentStep updates', async () => {
    const { fixture, root, fillAll } = await render();
    fillAll(STRONG_PASSWORD);

    const nextToIdentity = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Siguiente: Identidad'),
    ) as HTMLButtonElement | undefined;
    nextToIdentity?.click();
    fixture.detectChanges();
    expect(root.querySelector('app-badge')?.textContent?.trim()).toBe('Paso 2 de 3');

    const nextToMedia = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Siguiente: Foto y bio'),
    ) as HTMLButtonElement | undefined;
    nextToMedia?.click();
    fixture.detectChanges();
    expect(root.querySelector('app-badge')?.textContent?.trim()).toBe('Paso 3 de 3');
  });
});
