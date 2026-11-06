import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { ViewState } from '../../../core/models/view-state.model';
import { AuthPageContainerComponent } from './auth-page-container.component';

const STATE_SELECTORS: readonly (readonly [ViewState, string])[] = [
  ['LOADING', 'app-skeleton-loader'],
  ['EMPTY', 'app-empty-state-card'],
  ['QUOTA_LOCKED_403', 'app-quota-upgrade-modal'],
  ['ERROR', 'app-problem-details-banner'],
];

async function render() {
  await TestBed.configureTestingModule({
    imports: [AuthPageContainerComponent],
    providers: [provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(AuthPageContainerComponent);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
  const show = (state: ViewState): void => {
    fixture.componentInstance.state.set(state);
    fixture.detectChanges();
  };
  const press = (label: string): void => {
    const buttons = Array.from(root.querySelectorAll('button'));
    buttons.find((button) => button.textContent?.includes(label))?.click();
    fixture.detectChanges();
  };
  return { fixture, root, show, press, navigate };
}

describe('AuthPageContainerComponent (characterization)', () => {
  it('Given the auth page, When it initializes, Then the tab is titled and kept out of indexes', async () => {
    await render();

    expect(TestBed.inject(Title).getTitle()).toBe('SymbioLink · Onboarding y Autenticación');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
  });

  it.each(STATE_SELECTORS)('Given the %s view state, When rendered, Then it shows %s', async (state, selector) => {
    const { show, root } = await render();

    show(state);

    expect(root.querySelector(selector)).not.toBeNull();
  });

  it('Given the LOADED state, When rendered, Then the registration form and the pipeline panel are shown', async () => {
    const { root } = await render();

    expect(root.querySelector('app-register-form')).not.toBeNull();
    expect(root.querySelector('app-login-form')).toBeNull();
    expect(root.textContent).toContain('Aprovisionamiento transaccional');
  });

  it('Given the registration form, When the user already has an account, Then the login form replaces it', async () => {
    const { root, press } = await render();

    press('Ya tengo una cuenta');

    expect(root.querySelector('app-login-form')).not.toBeNull();
    expect(root.querySelector('app-register-form')).toBeNull();
  });

  it('Given the page, When rendered, Then it has a single h1 about onboarding', async () => {
    const { root } = await render();

    const headings = root.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toContain('Onboarding');
  });

  it('Given a successful registration, When it is submitted, Then the user is sent to the dashboard', async () => {
    const { fixture, navigate } = await render();

    fixture.componentInstance.handleRegistration({
      email: 'ana@example.com',
      password: 'a-very-long-passphrase',
      username: 'ana',
      displayName: 'Ana',
    });

    expect(navigate).toHaveBeenCalledWith(['/dashboard']);
  });
});
