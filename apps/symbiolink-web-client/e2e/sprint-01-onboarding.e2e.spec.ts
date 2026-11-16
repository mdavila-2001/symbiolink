import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const API = '/api/v1';
const PLAN_BASIC = 'Plan BASICO · $0.00 / mes';
const PLAN_PRO = 'Plan PRO · $9.99 / mes';
const LOCK_THRESHOLD = 5;

interface Identity {
  readonly displayName: string;
  readonly username: string;
  readonly email: string;
  readonly password: string;
}

function freshIdentity(): Identity {
  const tag = randomUUID().replaceAll('-', '').slice(0, 8);
  return {
    displayName: `E2E ${tag}`,
    username: `e2e-${tag}`,
    email: `e2e-${tag}@symbiolink.test`,
    password: `E2e-Sprint01-${tag}-Pass!`,
  };
}

async function fillRegisterForm(page: Page, identity: Identity): Promise<void> {
  await page.locator('#reg-display-name').fill(identity.displayName);
  await page.locator('#reg-username').fill(identity.username);
  await page.locator('#reg-email').fill(identity.email);
  await page.locator('#reg-password').fill(identity.password);
}

async function submitLogin(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/auth');
  await page.getByText('Ya tengo una cuenta').click();
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);
  await page.locator('button[type=submit]').click();
}

test.describe('Sprint 01 · onboarding through the real stack', () => {
  test('Given an anonymous visitor, When opening /dashboard, Then the guard sends them to /auth with the returnUrl', async ({
    page,
  }) => {
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/auth\?returnUrl=%2Fdashboard$/);
  });

  test('Given a new visitor, When registering, Then the dashboard shows the real plan and the session survives a reload', async ({
    page,
  }) => {
    const identity = freshIdentity();
    await page.goto('/auth');
    await fillRegisterForm(page, identity);

    const registered = page.waitForResponse((r) => r.url().endsWith(`${API}/auth/register`));
    await page.locator('button[type=submit]').click();
    const registerResponse = await registered;
    expect(registerResponse.status(), 'register goes through the same-origin SSR proxy').toBe(201);
    expect(new URL(registerResponse.url()).origin).toBe(new URL(page.url()).origin);

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(PLAN_BASIC)).toBeVisible();
    await expect(page.getByText(identity.displayName).first()).toBeVisible();

    await page.reload();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(PLAN_BASIC)).toBeVisible();
  });

  test('Given a signed-in user, When upgrading, downgrading and signing out, Then the plan follows and the session is closed', async ({
    page,
  }) => {
    const identity = freshIdentity();
    await page.goto('/auth');
    await fillRegisterForm(page, identity);
    await page.locator('button[type=submit]').click();
    await expect(page.getByText(PLAN_BASIC)).toBeVisible();

    await page.getByRole('button', { name: 'Pasar al Plan Pro' }).click();
    await expect(page).toHaveURL(/\/dashboard\/payments\/mock-checkout/);
    await page.getByRole('button', { name: /Pagar \$9\.99 USD/ }).click();
    await expect(page.getByText(PLAN_PRO)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('/∞').first()).toBeVisible();

    await page.getByRole('button', { name: 'Volver al Plan Básico' }).click();
    await expect(page.getByText(PLAN_BASIC)).toBeVisible();

    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/auth$/);
    expect(await page.evaluate(() => sessionStorage.length)).toBe(0);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/auth\?returnUrl=/);
  });

  test('Given a registered email, When registering it again, Then the real RFC 9457 banner is shown', async ({
    page,
    request,
  }) => {
    const identity = freshIdentity();
    const created = await request.post(`${API}/auth/register`, {
      data: { email: identity.email, password: identity.password },
    });
    expect(created.status()).toBe(201);

    await page.goto('/auth');
    await fillRegisterForm(page, identity);
    await page.locator('button[type=submit]').click();
    await expect(page.getByText('ERR_EMAIL_ALREADY_EXISTS_409')).toBeVisible();
  });

  test('Given five wrong passwords, When signing in again, Then the account is locked (423) and Retry-After is readable', async ({
    page,
    request,
  }) => {
    const identity = freshIdentity();
    const created = await request.post(`${API}/auth/register`, {
      data: { email: identity.email, password: identity.password },
    });
    expect(created.status()).toBe(201);

    for (let attempt = 1; attempt <= LOCK_THRESHOLD; attempt += 1) {
      await submitLogin(page, identity.email, 'not-the-right-password');
      await expect(page.getByText('ERR_INVALID_CREDENTIALS_401')).toBeVisible();
    }
    await submitLogin(page, identity.email, identity.password);
    await expect(page.getByText('ERR_ACCOUNT_LOCKED_423')).toBeVisible();

    const locked = await request.post(`${API}/auth/login`, {
      data: { email: identity.email, password: identity.password },
    });
    expect(locked.status()).toBe(423);
    expect(Number(locked.headers()['retry-after'])).toBeGreaterThan(0);
  });
});
