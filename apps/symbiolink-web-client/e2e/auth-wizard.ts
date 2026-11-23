import type { Page } from '@playwright/test';

export interface RegisterIdentity {
  readonly displayName: string;
  readonly username: string;
  readonly email: string;
  readonly password: string;
}

/**
 * `/auth` abre en inicio de sesión y el registro es un asistente de 3 pasos: credenciales, identidad y
 * foto/bio. Deja el asistente en el último paso, con el botón de envío (`button[type=submit]`) visible.
 */
export async function fillRegisterWizard(page: Page, identity: RegisterIdentity): Promise<void> {
  await page.getByRole('button', { name: 'Crear nueva cuenta' }).click();
  await page.locator('#reg-email').fill(identity.email);
  await page.locator('#reg-password').fill(identity.password);
  await page.getByRole('button', { name: /Siguiente: Identidad/ }).click();
  await page.locator('#reg-display-name').fill(identity.displayName);
  await page.locator('#reg-username').fill(identity.username);
  await page.getByRole('button', { name: /Siguiente: Foto y bio/ }).click();
}
