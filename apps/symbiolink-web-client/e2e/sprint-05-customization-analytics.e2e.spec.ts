import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { fillRegisterWizard } from './auth-wizard';
import { deflateSync } from 'node:zlib';

const PLAN_BASIC = 'Plan BASICO · $0.00 / mes';
const HTTP_OK = 200;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const RGBA_CRC_POLY = 0xedb88320;
const CRC_TABLE = Array.from({ length: 256 }, (_, idx) => {
  let value = idx;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? RGBA_CRC_POLY ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

interface Identity {
  readonly displayName: string;
  readonly username: string;
  readonly email: string;
  readonly password: string;
}

function freshIdentity(): Identity {
  const tag = randomUUID().replaceAll('-', '').slice(0, 8);
  return {
    displayName: `Sprint05 ${tag}`,
    username: `s05-${tag}`,
    email: `s05-${tag}@symbiolink.test`,
    password: `E2e-Sprint05-${tag}-Pass!`,
  };
}

function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const header = Buffer.alloc(4);
  header.writeUInt32BE(data.length);
  const trailer = Buffer.alloc(4);
  trailer.writeUInt32BE(crc32(body));
  return Buffer.concat([header, body, trailer]);
}

function buildMinimalPng(): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(2, 0);
  header.writeUInt32BE(2, 4);
  header.set([8, 6, 0, 0, 0], 8);
  const row = Buffer.from([0, 24, 118, 210, 255, 24, 118, 210, 255]);
  const pixels = Buffer.concat([row, row]);
  return Buffer.concat([
    PNG_SIGNATURE,
    pngChunk('IHDR', header),
    pngChunk('IDAT', deflateSync(pixels)),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

async function registerCreator(page: Page, identity: Identity): Promise<void> {
  await page.goto('/auth');
  await fillRegisterWizard(page, identity);
  await page.locator('button[type=submit]').click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText(PLAN_BASIC)).toBeVisible();
}

async function addSocialLink(page: Page, sourceName: string, url: string): Promise<void> {
  await page.locator('#social-source-search').fill(sourceName);
  await page
    .getByRole('listbox', { name: 'Fuentes disponibles' })
    .getByRole('option', { name: sourceName })
    .first()
    .click();
  await page.locator('#social-url-input').fill(url);
  await page.getByRole('button', { name: 'Añadir red' }).click();
}

test.describe('Sprint 05 · profile customization, dynamic themes, analytics CQRS & admin tier limits', () => {
  test('Given a creator editing details, avatar WebP and social links, When opening /:username, Then SSR shows all edits and JSON-LD sameAs', async ({
    page,
  }) => {
    const identity = freshIdentity();
    const updatedName = `Estudio ${identity.username}`;
    const updatedBio = 'Arquitectura limpia y enlaces verificados';
    const githubUrl = `https://github.com/${identity.username}`;
    const linkedinUrl = `https://www.linkedin.com/in/${identity.username}`;

    await registerCreator(page, identity);
    // La tarjeta "+ Perfil y redes" del inspector también coincide con el texto: se apunta a la pestaña del navbar.
    await page.locator('button.nav__item', { hasText: 'Perfil y redes' }).click();

    await page.locator('#profile-display-name').fill(updatedName);
    await page.locator('#profile-bio-input').fill(updatedBio);
    const profileSaved = page.waitForResponse(
      (res) => res.url().includes('/details') && res.request().method() === 'PATCH',
    );
    await page.getByRole('button', { name: 'Guardar perfil' }).click();
    expect((await profileSaved).status()).toBe(HTTP_OK);

    await page.locator('#profile-avatar-upload').setInputFiles({
      name: 'avatar.png',
      mimeType: 'image/png',
      buffer: buildMinimalPng(),
    });
    await expect(page.getByText(/Avatar convertido a WebP|Imagen WebP deduplicada/)).toBeVisible({
      timeout: 15_000,
    });

    await addSocialLink(page, 'GitHub', githubUrl);
    await addSocialLink(page, 'LinkedIn', linkedinUrl);
    await page.getByRole('button', { name: 'Subir LinkedIn' }).click();
    // `2/8` es solo el contador del borrador local: se espera la respuesta real del PUT antes de navegar.
    const socialLinksSaved = page.waitForResponse(
      (res) => res.url().includes('/social-links') && res.request().method() === 'PUT',
    );
    await page.getByRole('button', { name: 'Guardar redes sociales' }).click();
    expect((await socialLinksSaved).status()).toBe(HTTP_OK);

    await page.getByRole('button', { name: /Bloques de contenido/ }).click();
    await page.getByPlaceholder('Ej. Servicios y consultoría').fill('Portafolio Técnico');
    const blockCreated = page.waitForResponse(
      (res) => res.url().includes('/blocks') && res.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Agregar bloque' }).click();
    expect((await blockCreated).status()).toBe(201);

    await page.goto(`/${identity.username}`);
    await expect(page.getByRole('heading', { level: 1, name: updatedName })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Portafolio Técnico' })).toBeVisible();
    await expect(page.getByText(updatedBio)).toBeVisible();
    await expect(page.locator('header.hero img')).toHaveAttribute('src', /\.webp/i);

    // Las redes sociales enlazan por /go/:id (clics unificados): el href es el redireccionador, no la URL final.
    const socialAnchors = page.locator('ul.channels a[target="_blank"][rel="noopener noreferrer"]');
    await expect(socialAnchors).toHaveCount(2);
    const goHrefs = await socialAnchors.evaluateAll((anchors) => anchors.map((a) => a.getAttribute('href') ?? ''));
    const destinations: string[] = [];
    for (const href of goHrefs) {
      expect(href).toMatch(/\/go\/[0-9a-f-]{36}$/);
      const redirect = await page.request.get(href, { maxRedirects: 0 });
      expect(redirect.status()).toBe(302);
      destinations.push(redirect.headers()['location'] ?? '');
    }
    expect(destinations).toEqual([linkedinUrl, githubUrl]);

    const jsonLdRaw = await page.locator('script#symbiolink-jsonld[type="application/ld+json"]').textContent();
    const jsonLd = JSON.parse(jsonLdRaw ?? '{}') as {
      readonly mainEntity?: { readonly sameAs?: readonly string[] };
    };
    expect(jsonLd.mainEntity?.sameAs).toEqual([linkedinUrl, githubUrl]);
  });

  test('Given a BASICO user browsing themes and analytics, When choosing a Pro feature, Then 403 upgrade modal opens and 7D UTC table renders', async ({
    page,
  }) => {
    const identity = freshIdentity();
    await registerCreator(page, identity);

    await page.locator('#new-link-title').fill('Enlace Analítica');
    await page.locator('#new-link-url').fill('https://symbiolink.io/stats-demo');
    await page.getByRole('button', { name: 'Insertar enlace en el árbol' }).click();
    await expect(page.getByRole('heading', { name: 'Enlace Analítica' })).toBeVisible();

    await page.getByRole('button', { name: /Catálogo de temas/ }).click();
    // El catalogo trae las 8 plantillas curadas (mas las que el admin publique): al menos esas.
    await expect(page.locator('article.template-card').first()).toBeVisible();
    expect(await page.locator('article.template-card').count()).toBeGreaterThanOrEqual(8);
    await page.getByRole('button', { name: /Aplicar tema/ }).first().click();

    await page.getByRole('button', { name: /Activar con Pro/ }).first().click();
    await expect(page.getByRole('button', { name: /Actualizar a Plan Pro/ })).toBeVisible({
      timeout: 10_000,
    });
    await page.getByRole('button', { name: 'Continuar con Plan Básico' }).click();

    await page.getByRole('link', { name: 'Analíticas y estadísticas' }).click();
    await expect(page).toHaveURL(/\/dashboard\/stats$/);
    await expect(page.getByRole('heading', { name: 'Analíticas de visitas y clics' })).toBeVisible();
    // ms-analytics conoce el perfil por un evento asíncrono: un creador recién registrado puede ver
    // el error de acceso unos segundos, así que se recarga hasta que la serie de 7 días aparezca.
    await expect(async () => {
      await page.reload();
      await expect(page.locator('.series-table tbody tr')).toHaveCount(7, { timeout: 3_000 });
    }).toPass({ timeout: 30_000, intervals: [1_000, 2_000] });

    await page.getByRole('button', { name: /Últimos 30 días/ }).click();
    await expect(page.getByRole('button', { name: /Actualizar a Plan Pro/ })).toBeVisible();
    await page.getByRole('button', { name: 'Continuar con Plan Básico' }).click();
    await expect(page.locator('.series-table tbody tr')).toHaveCount(7);
  });

  test('Given ROLE_ADMIN on /admin, When updating BASICO tier limits and restoring, Then confirmation notice displays cascade stats', async ({
    page,
  }) => {
    const adminEmail = process.env['E2E_ADMIN_EMAIL'];
    const adminPassword = process.env['E2E_ADMIN_PASSWORD'];
    test.skip(!adminEmail || !adminPassword, 'Requiere credenciales E2E_ADMIN_EMAIL / E2E_ADMIN_PASSWORD');

    await page.goto('/auth');
    await page.locator('#login-email').fill(adminEmail ?? '');
    await page.locator('#login-password').fill(adminPassword ?? '');
    await page.locator('button[type=submit]').click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.goto('/admin');
    await page.getByRole('tab', { name: 'Límites de Niveles' }).click();
    await page.locator('#max-links-BASICO').fill('6');
    await page.getByRole('button', { name: 'Guardar límites de Plan Básico' }).click();
    await expect(page.getByText(/Límites de BASICO actualizados/)).toBeVisible({ timeout: 10_000 });

    await page.locator('#max-links-BASICO').fill('5');
    await page.getByRole('button', { name: 'Guardar límites de Plan Básico' }).click();
    await expect(page.getByText(/Límites de BASICO actualizados/)).toBeVisible({ timeout: 10_000 });
  });
});
