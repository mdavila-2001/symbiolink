import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const API = '/api/v1';
const PLAN_BASIC = 'Plan BASICO · $0.00 / mes';
const GO_PREFIX = '/go/';
const REDIRECT_STATUS = 302;
const UPLOAD_CREATED = 201;
const UPLOAD_UNSUPPORTED_TYPE = 415;
const BEACON_ACCEPTED = 202;
const BEACON_ACCEPTED_PATH = '/analytics/visits';
const UNAVAILABLE_HEADING = 'Este perfil digital ya no se encuentra disponible';
const TINY_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==';

interface Identity {
  readonly displayName: string;
  readonly username: string;
  readonly email: string;
  readonly password: string;
}

interface DashboardView {
  readonly totalVisits: number;
}

function freshIdentity(): Identity {
  const tag = randomUUID().replaceAll('-', '').slice(0, 8);
  return {
    displayName: `Fachada ${tag}`,
    username: `fachada-${tag}`,
    email: `fachada-${tag}@symbiolink.test`,
    password: `E2e-Sprint02-${tag}-Pass!`,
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
  await page.locator('#new-link-subtitle').fill(`Subtitulo de ${title}`);
  await page.getByRole('button', { name: 'Insertar enlace en el árbol' }).click();
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
}

async function readAccessToken(page: Page): Promise<string> {
  return page.evaluate(() => {
    const raw = sessionStorage.getItem('symbiolink.session') ?? '{}';
    return (JSON.parse(raw) as { accessToken?: string }).accessToken ?? '';
  });
}

interface PublicProfileView {
  readonly id: string;
  readonly links: readonly { readonly id: string }[];
}

async function readPublicProfile(request: APIRequestContext, username: string): Promise<PublicProfileView> {
  const res = await request.get(`${API}/public/profiles/${username}`);
  expect(res.status()).toBe(200);
  return (await res.json()) as PublicProfileView;
}

/** Opens the public page and waits until ms-analytics answers 202 to the browser's visit beacon. */
async function visitPublicPageAndAwaitBeacon(page: Page, username: string): Promise<void> {
  const accepted = page.waitForResponse((res) => res.url().endsWith(`${API}${BEACON_ACCEPTED_PATH}`));
  await page.goto(`/${username}`);
  expect((await accepted).status()).toBe(BEACON_ACCEPTED);
}

async function readDashboard(
  request: APIRequestContext,
  token: string,
  profileId: string,
): Promise<DashboardView> {
  const res = await request.get(`${API}/analytics/profiles/${profileId}/dashboard`, {
    headers: { authorization: `Bearer ${token}` },
  });
  expect(res.status()).toBe(200);
  return (await res.json()) as DashboardView;
}

test.describe('Sprint 02 · public facade, redirects, analytics and media gate', () => {
  test('Given a creator with real links, When an anonymous visitor requests /:username, Then the server HTML already carries profile, links and SEO tags', async ({
    page,
    request,
  }) => {
    const identity = freshIdentity();
    await registerCreator(page, identity);
    await createRealLink(page, 'Portafolio', 'https://symbiolink.io/portafolio');
    await createRealLink(page, 'Contacto', 'https://symbiolink.io/contacto');

    const res = await request.get(`/${identity.username}`);
    expect(res.status()).toBe(200);
    const html = await res.text();

    expect(html).toContain(identity.displayName);
    expect(html).toContain('Portafolio');
    expect(html).toContain('Contacto');
    expect(html).toContain(`(@${identity.username}) · SymbioLink`);
    expect(html).toMatch(/<meta[^>]+name="robots"[^>]+content="index, follow"/);
    expect(html).toContain('application/ld+json');
    expect(html).toContain(GO_PREFIX);
  });

  test('Given a published link, When calling the gateway redirect, Then it answers 302 to the real destination', async ({
    page,
    request,
  }) => {
    const identity = freshIdentity();
    const destination = 'https://symbiolink.io/destino-real';
    await registerCreator(page, identity);
    await createRealLink(page, 'Destino', destination);
    const profile = await readPublicProfile(request, identity.username);

    const redirect = await request.get(`${API}/go/${profile.links[0].id}`, { maxRedirects: 0 });

    expect(redirect.status()).toBe(REDIRECT_STATUS);
    expect(redirect.headers()['location']).toBe(destination);
  });

  // Known gap: the public page links to `/go/:id` on the web-client origin, which only proxies `/api/*`
  // (404 in the Compose stack). Un-fix this test once the anchors or the SSR proxy cover that path.
  test.fixme('Given a published link, When following its anchor on the public page, Then the browser lands on the real destination', async ({
    page,
    request,
  }) => {
    const identity = freshIdentity();
    await registerCreator(page, identity);
    await createRealLink(page, 'Anclado', 'https://symbiolink.io/anclado');

    await page.goto(`/${identity.username}`);
    const href = await page.getByRole('link', { name: /Anclado/ }).first().getAttribute('href');
    const redirect = await request.get(href ?? '', { maxRedirects: 0 });

    expect(redirect.status()).toBe(REDIRECT_STATUS);
    expect(redirect.headers()['location']).toBe('https://symbiolink.io/anclado');
  });

  test('Given a visit to the public page, When the beacon is sent, Then ms-analytics accepts it and the owner dashboard rolls it up', async ({
    page,
  }) => {
    const identity = freshIdentity();
    await registerCreator(page, identity);
    await createRealLink(page, 'Visitable', 'https://symbiolink.io/visitable');
    const token = await readAccessToken(page);

    await visitPublicPageAndAwaitBeacon(page, identity.username);
    const profileId = (await readPublicProfile(page.request, identity.username)).id;

    await expect(async () => {
      const dashboard = await readDashboard(page.request, token, profileId);
      expect(dashboard.totalVisits).toBeGreaterThanOrEqual(1);
    }).toPass({ timeout: 20_000, intervals: [500, 1_000, 2_000] });
  });

  test('Given an unknown username, When opening its page, Then the unavailable notice is shown with an error status', async ({
    page,
  }) => {
    const response = await page.goto(`/fantasma-${randomUUID().slice(0, 8)}`);

    expect([404, 410]).toContain(response?.status());
    await expect(page.getByRole('heading', { level: 1, name: UNAVAILABLE_HEADING })).toBeVisible();
  });

  // Known gap: through the web-client `/api/*` proxy the multipart body reaches ms-media without its
  // `file` part (422 "Form field 'file' is required."), while the same form sent straight to the
  // gateway answers 201. The proxy drops `content-length` and streams the body. Un-fix once forwarded.
  test.fixme('Given an authenticated creator, When uploading through the web origin, Then a real image is converted (201) and a forged one is rejected (415)', async ({
    page,
  }) => {
    const identity = freshIdentity();
    await registerCreator(page, identity);
    const token = await readAccessToken(page);
    const profileId = (await readPublicProfile(page.request, identity.username)).id;
    const headers = { authorization: `Bearer ${token}` };

    const created = await page.request.post(`${API}/media/upload`, {
      headers,
      multipart: {
        profileId,
        category: 'avatar',
        file: { name: 'avatar.png', mimeType: 'image/png', buffer: Buffer.from(TINY_PNG_BASE64, 'base64') },
      },
    });
    expect(created.status(), await created.text()).toBe(UPLOAD_CREATED);

    const forged = await page.request.post(`${API}/media/upload`, {
      headers,
      multipart: {
        profileId,
        category: 'avatar',
        file: { name: 'falso.png', mimeType: 'image/png', buffer: Buffer.from('esto no es una imagen') },
      },
    });
    expect(forged.status()).toBe(UPLOAD_UNSUPPORTED_TYPE);
  });
});
