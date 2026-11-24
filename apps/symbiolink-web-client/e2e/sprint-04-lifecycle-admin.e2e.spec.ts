import { expect, test, type Page } from '@playwright/test';
import { fillRegisterWizard } from './auth-wizard';
import { randomUUID } from 'node:crypto';

const PLAN_BASIC = 'Plan BASICO · $0.00 / mes';
const PLAN_PRO = 'Plan PRO · $9.99 / mes';
const BRANDING_FOOTER = 'Presencia verificada en SymbioLink';

interface Identity {
  readonly displayName: string;
  readonly username: string;
  readonly email: string;
  readonly password: string;
}

function freshIdentity(prefix = 's4'): Identity {
  const tag = randomUUID().replaceAll('-', '').slice(0, 8);
  return {
    displayName: `Creator ${tag}`,
    username: `${prefix}-${tag}`,
    email: `${prefix}-${tag}@symbiolink.test`,
    password: `E2e-Sprint04-${tag}-Pass!`,
  };
}

async function registerCreator(page: Page, identity: Identity): Promise<void> {
  await page.goto('/auth');
  await fillRegisterWizard(page, identity);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText(PLAN_BASIC)).toBeVisible();
}

async function createRealLink(page: Page, title: string, url: string): Promise<void> {
  await page.locator('#new-link-title').fill(title);
  await page.locator('#new-link-url').fill(url);
  await page.locator('#new-link-subtitle').fill('Recurso Sprint 04');
  await page.getByRole('button', { name: 'Insertar enlace en el árbol' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
}

async function upgradeToProViaMockCheckout(page: Page): Promise<void> {
  await page.getByRole('button', { name: 'Pasar al Plan Pro' }).click();
  await expect(page).toHaveURL(/\/dashboard\/payments\/mock-checkout/);
  await page.getByRole('button', { name: /Pagar \$9\.99 USD/ }).click();
  await expect(page).toHaveURL(/\/dashboard\?payment_id=.*outcome=SUCCEEDED/);
  await expect(page.getByText(PLAN_PRO)).toBeVisible({ timeout: 15_000 });
}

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

async function loginExistingAccount(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/auth');
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill(password);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/dashboard$/);
}

test.describe('Sprint 04 · subscription lifecycle, refund recovery and admin guard', () => {
  test('Given an upgraded PRO user, When canceling at period end via modal, Then cancellation persists across reload and PRO benefits stay active', async ({
    page,
  }) => {
    const identity = freshIdentity('cancel');
    await registerCreator(page, identity);
    await createRealLink(page, 'Recurso PRO Sostenido', 'https://symbiolink.io/pro-stay');
    await upgradeToProViaMockCheckout(page);
    await enableHideBrandingOnceProPropagated(page);

    await page.getByRole('button', { name: 'Ciclo de vida y reembolsos' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancelar suscripción a fin de ciclo' }).click();
    await dialog.getByRole('button', { name: 'Confirmar cancelación' }).click();

    await expect(dialog.getByText('Cancelación programada')).toBeVisible({ timeout: 10_000 });
    await expect(dialog.getByText(/Tu plan termina el \d{4}-\d{2}-\d{2}/)).toBeVisible();
    await dialog.getByRole('button', { name: 'Cerrar ventana' }).click();

    await expect(page.getByText('Tu suscripción terminará al finalizar el ciclo')).toBeVisible();
    await page.reload();
    await expect(page.getByText(PLAN_PRO)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Tu suscripción terminará al finalizar el ciclo')).toBeVisible();

    await page.goto(`/${identity.username}`);
    await expect(page.getByText('Recurso PRO Sostenido')).toBeVisible();
    await expect(page.getByText(BRANDING_FOOTER)).toHaveCount(0);
  });

  test('Given a reloaded PRO session without cached payment, When requesting full refund via modal, Then GET /payments/latest recovers payment and cascades back to BASICO', async ({
    page,
  }) => {
    const identity = freshIdentity('refund');
    await registerCreator(page, identity);
    await createRealLink(page, 'Recurso Reembolsado', 'https://symbiolink.io/refunded');
    await upgradeToProViaMockCheckout(page);
    await enableHideBrandingOnceProPropagated(page);

    await page.goto('/dashboard');
    await expect(page.getByText(PLAN_PRO)).toBeVisible({ timeout: 15_000 });

    const latestPaymentPromise = page.waitForResponse(
      (res) => res.url().includes('/api/v1/payments/latest') && res.request().method() === 'GET',
    );
    await page.getByRole('button', { name: 'Ciclo de vida y reembolsos' }).click();
    const latestRes = await latestPaymentPromise;
    expect(latestRes.status()).toBe(200);

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Ventana <= 48h (100% íntegro)')).toBeVisible();
    await expect(dialog.getByText('$9.99 USD').first()).toBeVisible();

    await dialog.getByRole('button', { name: 'Solicitar devolución' }).click();
    await dialog.getByRole('button', { name: 'Confirmar devolución' }).click();

    await expect(page.getByText(PLAN_BASIC)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Cambio al Plan Básico aplicado')).toBeVisible();
    await expect(page.getByText(/Devolución confirmada \(\$9\.99 USD\)/)).toBeVisible();
    await page.getByRole('button', { name: 'Entendido' }).click();

    await expect(async () => {
      await page.goto(`/${identity.username}`);
      await expect(page.getByText('Recurso Reembolsado')).toBeVisible({ timeout: 2_000 });
      await expect(page.getByText(BRANDING_FOOTER)).toBeVisible({ timeout: 2_000 });
    }).toPass({ timeout: 15_000, intervals: [500, 1_000] });
  });

  test('Given a ROLE_USER account, When navigating directly to /admin, Then adminRoleGuard redirects to /dashboard with zero admin API requests', async ({
    page,
  }) => {
    const identity = freshIdentity('guard');
    await registerCreator(page, identity);

    const adminRequests: string[] = [];
    page.on('request', (req) => {
      if (req.url().includes('/api/v1/admin/')) {
        adminRequests.push(`${req.method()} ${req.url()}`);
      }
    });

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText(PLAN_BASIC)).toBeVisible();
    expect(adminRequests).toEqual([]);
  });

  test('Given a ROLE_ADMIN account via E2E_ADMIN_EMAIL, When moderating an account and inspecting admin tabs, Then suspension revokes session and admin console operates cleanly', async ({
    page,
    browser,
  }) => {
    const adminEmail = process.env['E2E_ADMIN_EMAIL'];
    const adminPassword = process.env['E2E_ADMIN_PASSWORD'];
    test.skip(!adminEmail || !adminPassword, 'Requiere E2E_ADMIN_EMAIL y E2E_ADMIN_PASSWORD configurados');

    const victimContext = await browser.newContext();
    const victimPage = await victimContext.newPage();
    const tag = randomUUID().replaceAll('-', '').slice(0, 8);
    const victim: Identity = {
      displayName: `Victim ${tag}`,
      username: `z-${tag}q`,
      email: `z-${tag}q@symbiolink.test`,
      password: `E2e-Victim-${tag}-Pass!`,
    };
    const victimMaskedEmail = 'z***q@symbiolink.test';
    await registerCreator(victimPage, victim);

    await loginExistingAccount(page, adminEmail ?? '', adminPassword ?? '');
    const adminLink = page.getByRole('link', { name: 'Panel de administración' });
    await expect(adminLink).toBeVisible();
    await adminLink.click();
    await expect(page).toHaveURL(/\/admin$/);

    await expect(page.getByRole('heading', { name: 'Catálogo de Plantillas' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Minimalist Clean' })).toBeVisible();

    await page.getByRole('tab', { name: 'Moderación de Cuentas' }).click();
    const suspendBtn = page.getByRole('button', { name: `Suspender cuenta ${victimMaskedEmail}` }).first();
    await expect(suspendBtn).toBeVisible({ timeout: 10_000 });
    await suspendBtn.click();
    await page.getByRole('button', { name: 'Confirmar suspensión' }).click();
    await expect(page.getByRole('button', { name: `Reactivar cuenta ${victimMaskedEmail}` }).first()).toBeVisible({
      timeout: 10_000,
    });

    // La suspension de la cuenta llega a ms-profile por un evento asincrono: se espera a que el perfil publico
    // pase a 410 en vez de asumir que el cambio ya se aplico.
    await expect
      .poll(async () => (await victimPage.goto(`/${victim.username}`))?.status(), {
        timeout: 30_000,
        intervals: [1_000, 2_000],
      })
      .toBe(410);
    await expect(
      victimPage.getByRole('heading', { level: 1, name: 'Este perfil digital ya no se encuentra disponible' }),
    ).toBeVisible();

    await page.getByRole('tab', { name: 'Límites de Niveles' }).click();
    await expect(page.getByRole('heading', { name: 'Configuración de Niveles y Cuotas' })).toBeVisible();

    await victimContext.close();
  });
});
