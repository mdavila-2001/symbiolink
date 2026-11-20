import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jwtAuthInterceptor } from '../../../../core/interceptors/jwt-auth.interceptor';
import { rfc9457ErrorInterceptor } from '../../../../core/interceptors/rfc9457-error.interceptor';
import { AuthStateService } from '../../../../core/services/auth-state.service';
import { statusOf } from '../../../../core/testing/http-fixtures';
import { fakeTokenPair } from '../../../../core/testing/jwt-fixtures';
import { LoginFormComponent } from '../../components/login-form/login-form.component';
import { RegisterFormComponent } from '../../components/register-form/register-form.component';
import { AuthPageContainerComponent } from './auth-page-container.component';

const NOW = Date.UTC(2026, 10, 7, 12, 0, 0);
const LOGIN = { email: 'ana@symbio.io', password: 'a-very-long-passphrase' };
const BASIC_PLAN = {
  subscriptionId: 's1',
  accountId: 'a1',
  tier: 'BASICO',
  name: 'Plan Básico',
  status: 'ACTIVE',
  price: 0,
  currency: 'USD',
  currentPeriodStart: '2026-11-07T12:00:00Z',
  currentPeriodEnd: null,
  entitlements: { maxProfiles: 1, maxActiveLinks: 5, premiumTemplates: false, removeBranding: false, scheduledLinks: false, advancedAnalytics: false },
};

function problem(status: number, code: string, traceId = 'tr') {
  return { type: 'x', title: code, status, detail: `${code} detail`, instance: '/', code, timestamp: 't', traceId };
}

async function render(returnUrl: string | null = null) {
  await TestBed.configureTestingModule({
    imports: [AuthPageContainerComponent],
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([jwtAuthInterceptor, rfc9457ErrorInterceptor])),
      provideHttpClientTesting(),
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { queryParamMap: convertToParamMap(returnUrl === null ? {} : { returnUrl }) } },
      },
    ],
  }).compileComponents();
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(AuthPageContainerComponent);
  fixture.detectChanges();
  return { fixture, navigate, controller: TestBed.inject(HttpTestingController) };
}

function submitLogin(fixture: ComponentFixture<AuthPageContainerComponent>): void {
  fixture.componentInstance.mode.set('LOGIN');
  fixture.detectChanges();
  fixture.debugElement.query(By.directive(LoginFormComponent)).componentInstance.loginSubmitted.emit(LOGIN);
  fixture.detectChanges();
}

function text(fixture: ComponentFixture<AuthPageContainerComponent>): string {
  return (fixture.nativeElement as HTMLElement).textContent ?? '';
}

async function completeLogin(controller: HttpTestingController): Promise<void> {
  (await vi.waitFor(() => controller.expectOne('/api/v1/auth/login'))).flush(fakeTokenPair(NOW + 900_000));
  (await vi.waitFor(() => controller.expectOne('/api/v1/plans/me'))).flush(BASIC_PLAN);
}

describe('AuthPageContainerComponent · real flows', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('Given valid credentials, When logging in, Then it shows LOADING, signs in and opens the dashboard', async () => {
    const { fixture, navigate, controller } = await render();

    submitLogin(fixture);
    expect(fixture.componentInstance.state()).toBe('LOADING');
    expect((fixture.nativeElement as HTMLElement).querySelector('app-skeleton-loader')).not.toBeNull();
    await completeLogin(controller);
    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/dashboard'));

    expect(TestBed.inject(AuthStateService).isAuthenticated()).toBe(true);
    expect(fixture.componentInstance.state()).toBe('LOADED');
  });

  it('Given an internal returnUrl, When logging in, Then the user returns there', async () => {
    const { fixture, navigate, controller } = await render('/dashboard?tab=themes');

    submitLogin(fixture);
    await completeLogin(controller);

    await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/dashboard?tab=themes'));
  });

  it.each(['//evil.example/phish', 'https://evil.example', 'javascript:alert(1)'])(
    'Given the unsafe returnUrl %s, When logging in, Then it is ignored in favour of /dashboard',
    async (returnUrl) => {
      const { fixture, navigate, controller } = await render(returnUrl);

      submitLogin(fixture);
      await completeLogin(controller);

      await vi.waitFor(() => expect(navigate).toHaveBeenCalledWith('/dashboard'));
    },
  );

  it('Given wrong credentials, When logging in, Then the real problem is shown and nobody is redirected', async () => {
    const { fixture, navigate, controller } = await render();

    submitLogin(fixture);
    (await vi.waitFor(() => controller.expectOne('/api/v1/auth/login'))).flush(
      problem(401, 'ERR_INVALID_CREDENTIALS_401', 'trace-77'),
      statusOf(401),
    );
    await vi.waitFor(() => expect(fixture.componentInstance.state()).toBe('ERROR'));
    fixture.detectChanges();

    expect(text(fixture)).toContain('ERR_INVALID_CREDENTIALS_401');
    expect(text(fixture)).toContain('trace-77');
    expect(navigate).not.toHaveBeenCalled();
    expect(TestBed.inject(AuthStateService).isAuthenticated()).toBe(false);
  });

  it('Given a locked account, When logging in, Then the banner explains the 423', async () => {
    const { fixture, controller } = await render();

    submitLogin(fixture);
    (await vi.waitFor(() => controller.expectOne('/api/v1/auth/login'))).flush(
      problem(423, 'ERR_ACCOUNT_LOCKED_423'),
      statusOf(423, { 'Retry-After': '900' }),
    );
    await vi.waitFor(() => expect(fixture.componentInstance.state()).toBe('ERROR'));
    fixture.detectChanges();

    expect(text(fixture)).toContain('ERR_ACCOUNT_LOCKED_423');
  });

  it('Given an email already registered, When registering, Then the 409 is shown and the form can be reopened', async () => {
    const { fixture, controller } = await render();
    fixture.componentInstance.mode.set('REGISTER');
    fixture.detectChanges();
    const register = fixture.debugElement.query(By.directive(RegisterFormComponent)).componentInstance;
    register.registerSubmitted.emit({ ...LOGIN, username: 'ana_dev', displayName: 'Ana' });
    fixture.detectChanges();

    (await vi.waitFor(() => controller.expectOne('/api/v1/auth/register'))).flush(
      problem(409, 'ERR_EMAIL_ALREADY_EXISTS_409'),
      statusOf(409),
    );
    await vi.waitFor(() => expect(fixture.componentInstance.state()).toBe('ERROR'));
    fixture.detectChanges();

    expect(text(fixture)).toContain('ERR_EMAIL_ALREADY_EXISTS_409');
    fixture.componentInstance.state.set('LOADED');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-register-form')).not.toBeNull();
  });
});
