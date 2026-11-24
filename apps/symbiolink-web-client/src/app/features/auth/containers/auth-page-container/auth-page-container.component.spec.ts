import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { routes } from '../../../../app.routes';
import { AuthPageContainerComponent } from './auth-page-container.component';

async function render() {
  await TestBed.configureTestingModule({
    imports: [AuthPageContainerComponent],
    providers: [provideRouter(routes)],
  }).compileComponents();
  const fixture = TestBed.createComponent(AuthPageContainerComponent);
  fixture.detectChanges();
  return fixture;
}

describe('AuthPageContainerComponent', () => {
  it('Given the page, When rendered, Then it has one h1 and the login form first', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelectorAll('h1')).toHaveLength(1);
    expect(root.querySelector('app-login-form')).toBeTruthy();
    expect(root.querySelector('app-register-form')).toBeNull();
  });

  it('Given the login form, When it asks for register, Then the register form replaces it', async () => {
    const fixture = await render();
    fixture.componentInstance.mode.set('REGISTER');
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('app-register-form')).toBeTruthy();
    expect(root.querySelector('app-login-form')).toBeNull();
  });

  it.each([
    ['LOADING', 'app-skeleton-loader'],
    ['EMPTY', 'app-empty-state-card'],
    ['QUOTA_LOCKED_403', 'app-quota-upgrade-modal'],
    ['ERROR', 'app-problem-details-banner'],
  ] as const)('Given state %s, When rendered, Then %s shows', async (state, selector) => {
    const fixture = await render();
    fixture.componentInstance.state.set(state);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector(selector)).toBeTruthy();
  });

  it('Given the page, When initialised, Then the title is set and robots is noindex', async () => {
    await render();

    expect(TestBed.inject(Title).getTitle()).toContain('Onboarding');
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex, nofollow');
  });

  it('Given the loaded auth page, When rendered, Then it shows the 3 onboarding steps without any fake profile showcase card', async () => {
    const fixture = await render();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelectorAll('.auth__step')).toHaveLength(3);
    expect(root.querySelector('.showcase-card')).toBeNull();
    expect(root.textContent).not.toContain('Valeria Montes');
  });
});
