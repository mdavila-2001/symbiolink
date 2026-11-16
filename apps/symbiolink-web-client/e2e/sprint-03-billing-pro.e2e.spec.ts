import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const API = '/api/v1';
const PLAN_BASIC = 'Plan BASICO · $0.00 / mes';
const PLAN_PRO = 'Plan PRO · $9.99 / mes';
const PRO_UPGRADE_BUTTON = 'Actualizar a Plan Pro ($9.99 / mes)';
const BRANDING_FOOTER = 'Presencia verificada en SymbioLink';

interface Identity {
  readonly displayName: string;
  readonly username: string;
  readonly email: string;
  readonly password: string;
}

function freshIdentity(): Identity {
  const tag = randomUUID().replaceAll('-', '').slice(0, 8);
  return {
    displayName: `Pro ${tag}`,
    username: `pro-${tag}`,
    email: `pro-${tag}@symbiolink.test`,
    password: `E2e-Sprint03-${tag}-Pass!`,
  };
}

async function registerCreator(page: Page, identity: Identity): Promise<void> {
  await page.goto('/auth');
  await page.locator('#reg-display-name').fill(identity.displayName);
  await page.locator('#reg-username').fill(identity.username);
  await page.locator('#reg-email').fill(identity.email);
  await page.locator('#reg-password').fill(identity.password);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText(PLAN_BASIC)).toBeVisible();
}

async function createRealLink(page: Page, title: string, url: string): Promise<void> {
  await page.locator('#new-link-title').fill(title);
  await page.locator('#new-link-url').fill(url);
  await page.locator('#new-link-subtitle').fill('Recurso real persistido');
  await page.getByRole('button', { name: 'Insertar enlace en el árbol' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
}

function toDatetimeLocal(date: Date): string {
  const localMs = date.getTime() - date.getTimezoneOffset() * 60_000;
  return new Date(localMs).toISOString().slice(0, 16);
}

/**
 * Waits cleanly for asynchronous `plan.entitlements.changed` delivery from
 * `ms-plan-relay` into `ms-profile` before verifying hide-branding state.
 */
async function enableHideBrandingOnceProPropagated(page: Page): Promise<void> {
  const toggle = page.locator('#studio-hide-branding');
  const dismissBtn = page.getByRole('button', { name: 'Continuar con Plan Básico' });
  await expect(async () => {
    if (await dismissBtn.isVisible()) {
      await dismissBtn.click();
    }
    if ((await toggle.getAttribute('aria-checked')) !== 'true') {
      await toggle.click();
    }
    await expect(toggle).toHaveAttribute('aria-checked', 'true', { timeout: 1_500 });
  }).toPass({ timeout: 15_000, intervals: [500, 1_000] });
}

test.describe('Sprint 03 · real links SSR, monthly checkout and PRO capabilities', () => {
  test('Given a new creator, When managing real links, Then demo links stay absent and SSR renders persisted data', async ({
    page,
  }) => {
    const identity = freshIdentity();
    await registerCreator(page, identity);
    await expect(page.getByText('Blog Técnico de Ingeniería')).toHaveCount(0);

    await createRealLink(page, 'Sitio Oficial', 'https://symbiolink.io/oficial');
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Sitio Oficial' })).toBeVisible();

    await page.goto(`/${identity.username}`);
    await expect(page.getByRole('heading', { level: 1, name: identity.displayName })).toBeVisible();
    await expect(page.getByText('Sitio Oficial')).toBeVisible();
    await expect(page.getByText(BRANDING_FOOTER)).toBeVisible();
  });

  test('Given direct upgrade on BASICO, When calling API, Then 403 ERR_DIRECT_UPGRADE_DISABLED_403 is returned', async ({
    page,
  }) => {
    const identity = freshIdentity();
    await registerCreator(page, identity);

    const status = await page.evaluate(async (api) => {
      const session = JSON.parse(sessionStorage.getItem('symbiolink.session') ?? '{}') as {
        accessToken?: string;
      };
      const res = await fetch(`${api}/plans/upgrade`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${session.accessToken ?? ''}`,
        },
        body: JSON.stringify({ targetPlan: 'PRO' }),
      });
      return { status: res.status, body: await res.json() };
    }, API);

    expect(status.status).toBe(403);
    expect(status.body.code).toBe('ERR_DIRECT_UPGRADE_DISABLED_403');
  });

  test('Given a BASICO account, When upgrading via mock checkout, Then PRO unlocks hide-branding and link scheduling', async ({
    page,
  }) => {
    const identity = freshIdentity();
    await registerCreator(page, identity);
    await createRealLink(page, 'Taller PRO', 'https://symbiolink.io/taller');

    await page.locator('#studio-hide-branding').click();
    await expect(page.getByRole('button', { name: PRO_UPGRADE_BUTTON })).toBeVisible();
    await page.getByRole('button', { name: PRO_UPGRADE_BUTTON }).click();

    await expect(page).toHaveURL(/\/dashboard\/payments\/mock-checkout/);
    await page.getByRole('button', { name: /Pagar \$9\.99 USD/ }).click();

    await expect(page).toHaveURL(/\/dashboard\?payment_id=.*outcome=SUCCEEDED/);
    await expect(page.getByText(PLAN_PRO)).toBeVisible({ timeout: 15_000 });

    await enableHideBrandingOnceProPropagated(page);
    await page.getByRole('button', { name: 'Programar Taller PRO' }).click();
    await page.getByLabel('Inicio de programación').fill(toDatetimeLocal(new Date(Date.now() - 60_000)));
    await page.getByLabel('Fin de programación').fill(toDatetimeLocal(new Date(Date.now() + 3_600_000)));
    await page.getByRole('button', { name: 'Guardar horario' }).click();
    await expect(page.getByRole('button', { name: 'Guardar horario' })).toHaveCount(0);

    await page.goto(`/${identity.username}`);
    await expect(page.getByText('Taller PRO')).toBeVisible();
    await expect(page.getByText(BRANDING_FOOTER)).toHaveCount(0);
  });

  test('Given an active PRO user, When mock checkout fails for Enterprise, Then user returns with failure notification', async ({
    page,
  }) => {
    const identity = freshIdentity();
    await registerCreator(page, identity);

    await page.getByRole('button', { name: 'Pasar al Plan Pro' }).click();
    await page.getByRole('button', { name: /Pagar \$9\.99 USD/ }).click();
    await expect(page.getByText(PLAN_PRO)).toBeVisible({ timeout: 15_000 });

    await page.getByRole('button', { name: 'Pasar a Enterprise' }).click();
    await expect(page).toHaveURL(/\/dashboard\/payments\/mock-checkout/);
    await page.getByRole('button', { name: 'Fallar pago' }).click();

    await expect(page).toHaveURL(/\/dashboard\?payment_id=.*outcome=FAILED/);
    await expect(page.getByText(PLAN_PRO)).toBeVisible();
    await expect(page.getByText('Código: ERR_PAYMENT_FAILED_402')).toBeVisible({ timeout: 15_000 });
  });
});
