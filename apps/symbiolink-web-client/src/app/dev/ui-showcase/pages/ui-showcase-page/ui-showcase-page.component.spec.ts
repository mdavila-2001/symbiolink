import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it } from 'vitest';
import { UiShowcasePageComponent } from './ui-showcase-page.component';

async function renderAt(url: string): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [provideRouter([{ path: 'dev/ui', component: UiShowcasePageComponent }])],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url, UiShowcasePageComponent);
  harness.detectChanges();
  return harness.routeNativeElement as HTMLElement;
}

// La página sin `?section` renderiza todas las secciones: con la suite en paralelo supera los 5 s por defecto.
const SLOW_PAGE_TIMEOUT_MS = 20_000;

describe('UiShowcasePageComponent', { timeout: SLOW_PAGE_TIMEOUT_MS }, () => {
  it('Given no section param, When rendered, Then every atom section is present', async () => {
    const root = await renderAt('/dev/ui');

    expect(root.querySelector('#button')).not.toBeNull();
    expect(root.querySelector('#spinner')).not.toBeNull();
  });

  it('Given ?section=button, When rendered, Then only the button section is present', async () => {
    const root = await renderAt('/dev/ui?section=button');

    expect(root.querySelector('#button')).not.toBeNull();
    expect(root.querySelector('#spinner')).toBeNull();
  });

  it('Given an unknown section, When rendered, Then an empty-state message is shown', async () => {
    const root = await renderAt('/dev/ui?section=zzz');

    expect(root.textContent).toContain('Sección desconocida');
  });

  it('Given the button section, When rendered, Then every variant has an idle, disabled and loading cell', async () => {
    const root = await renderAt('/dev/ui?section=button');

    const rows = root.querySelectorAll('#button tbody tr');
    expect(rows.length).toBeGreaterThanOrEqual(4);
    for (const row of Array.from(rows)) {
      expect(row.querySelectorAll('app-button')).toHaveLength(5);
    }
    expect(root.querySelectorAll('#button app-button[data-preview="hover"]').length).toBeGreaterThan(0);
  });

  it('Given the badge section, When rendered, Then each tone shows a count, an overflow and a label', async () => {
    const root = await renderAt('/dev/ui?section=badge');

    const texts = Array.from(root.querySelectorAll('#badge app-badge')).map((b) => b.textContent?.trim());
    expect(texts.filter((text) => text === '99+')).toHaveLength(5);
    expect(texts.filter((text) => text === 'Nuevo')).toHaveLength(5);
  });

  it('Given the chip section, When rendered, Then every tone covers static, selected, removable, loading and disabled', async () => {
    const root = await renderAt('/dev/ui?section=chip');

    const rows = root.querySelectorAll('#chip tbody tr');
    expect(rows).toHaveLength(5);
    expect(root.querySelectorAll('#chip button[aria-pressed="true"]').length).toBeGreaterThanOrEqual(5);
    expect(root.querySelectorAll('#chip .chip__remove').length).toBeGreaterThanOrEqual(5);
    expect(root.querySelectorAll('#chip [aria-busy="true"]').length).toBeGreaterThanOrEqual(5);
  });

  it.each(['text-input', 'number-input', 'textarea', 'select', 'phone-input'])(
    'Given the %s section, When rendered, Then six state cells exist and the invalid one shows its message',
    async (section) => {
      const root = await renderAt(`/dev/ui?section=${section}`);

      expect(root.querySelectorAll(`#${section} .cell-field`)).toHaveLength(6);
      expect(root.querySelectorAll(`#${section} [aria-invalid="true"]`)).toHaveLength(1);
      expect(root.querySelector(`#${section} [role="alert"]`)?.textContent).toContain('Mensaje de ejemplo');
      expect(root.querySelectorAll(`#${section} [data-preview="focus"]`)).toHaveLength(1);
    },
  );

  it.each([
    ['checkbox', 7],
    ['radio-group', 5],
    ['switch', 7],
  ])('Given the %s section, When rendered, Then %i state cells exist with one invalid or busy and one focus preview', async (section, cells) => {
    const root = await renderAt(`/dev/ui?section=${section}`);

    expect(root.querySelectorAll(`#${section} .cell-field`)).toHaveLength(cells);
    expect(root.querySelectorAll(`#${section} [data-preview="focus"]`)).toHaveLength(1);
    const flagged = root.querySelectorAll(`#${section} [aria-invalid="true"], #${section} [aria-busy="true"]`);
    expect(flagged.length).toBeGreaterThanOrEqual(1);
  });

  it('Given the file-input section, When rendered, Then six cells exist and a sample image preview is loaded', async () => {
    const root = await renderAt('/dev/ui?section=file-input');

    expect(root.querySelectorAll('#file-input .cell-field')).toHaveLength(6);
    expect(root.querySelectorAll('#file-input [aria-invalid="true"]')).toHaveLength(1);
    expect(root.querySelectorAll('#file-input [data-preview="focus"]')).toHaveLength(1);
    expect(root.querySelector('#file-input img')).not.toBeNull();
  });

  it('Given the date-input section, When rendered, Then four cells exist and the calendar dialog is open', async () => {
    const root = await renderAt('/dev/ui?section=date-input');

    expect(root.querySelectorAll('#date-input .cell-field')).toHaveLength(4);
    expect(root.querySelectorAll('#date-input [aria-invalid="true"]')).toHaveLength(1);
    expect(root.querySelector('#date-input dialog[open]')).not.toBeNull();
  });

  it('Given the default page, When rendered, Then no calendar dialog is opened automatically', async () => {
    const root = await renderAt('/dev/ui');

    expect(root.querySelector('dialog[open]')).toBeNull();
  });

  it.each(['skeleton-loader', 'empty-state-card', 'problem-details-banner', 'quota-upgrade-modal'])(
    'Given ?section=%s, When rendered, Then only that organism section is present',
    async (section) => {
      const root = await renderAt(`/dev/ui?section=${section}`);

      expect(root.querySelector(`#${section} app-${section}`)).not.toBeNull();
      expect(root.querySelector('#button')).toBeNull();
    },
  );

  it('Given the quota-upgrade-modal section, When rendered, Then both lock reasons are shown', async () => {
    const root = await renderAt('/dev/ui?section=quota-upgrade-modal');

    expect(root.querySelectorAll('#quota-upgrade-modal app-quota-upgrade-modal')).toHaveLength(2);
    expect(root.querySelector('#quota-upgrade-modal')?.textContent).toContain('El tema Creator requiere Plan Pro');
  });

  it('Given the problem-details-banner section, When rendered, Then the banner is announced as an alert', async () => {
    const root = await renderAt('/dev/ui?section=problem-details-banner');

    expect(root.querySelector('#problem-details-banner [role="alert"]')).not.toBeNull();
  });

  it('Given the page, When rendered, Then the nav groups atoms, molecules and organisms', async () => {
    const root = await renderAt('/dev/ui');

    const labels = Array.from(root.querySelectorAll('.showcase__group-label')).map((label) => label.textContent?.trim());
    expect(labels).toEqual(['Átomos', 'Moléculas', 'Organismos']);
    expect(root.querySelector('h1')?.textContent).toContain('Design system SymbioLink');
  });

  it('Given the link-button section, When rendered, Then every variant has real anchors and a block layout is shown', async () => {
    const root = await renderAt('/dev/ui?section=link-button');

    expect(root.querySelectorAll('#link-button tbody tr')).toHaveLength(4);
    expect(root.querySelectorAll('#link-button tbody a[href="/dev/ui"]')).toHaveLength(12);
    expect(root.querySelectorAll('#link-button app-link-button[layout="block"]')).toHaveLength(2);
    expect(root.querySelectorAll('#link-button app-link-button[data-preview="focus"]')).toHaveLength(4);
  });

  it('Given the avatar section, When rendered, Then each theme stage shows a small and a large portrait', async () => {
    const root = await renderAt('/dev/ui?section=avatar');

    expect(root.querySelectorAll('#avatar .stage--theme')).toHaveLength(4);
    expect(root.querySelectorAll('#avatar img.avatar--sm')).toHaveLength(4);
    expect(root.querySelectorAll('#avatar img.avatar--lg')).toHaveLength(4);
  });

  it('Given the panel section, When rendered, Then four tones and a headerless panel are shown', async () => {
    const root = await renderAt('/dev/ui?section=panel');

    for (const tone of ['subtle', 'warning', 'danger']) {
      expect(root.querySelectorAll(`#panel .panel--${tone}`), tone).toHaveLength(1);
    }
    expect(root.querySelectorAll('#panel .panel')).toHaveLength(5);
    expect(root.querySelectorAll('#panel .panel__header')).toHaveLength(4);
  });

  it('Given the page-header section, When rendered, Then two headers each carry one h1', async () => {
    const root = await renderAt('/dev/ui?section=page-header');

    expect(root.querySelectorAll('#page-header app-page-header')).toHaveLength(2);
    expect(root.querySelectorAll('#page-header h1')).toHaveLength(2);
  });

  it('Given the brand section, When rendered, Then one static brand and three linked ones are shown', async () => {
    const root = await renderAt('/dev/ui?section=brand');

    expect(root.querySelectorAll('#brand app-brand')).toHaveLength(4);
    expect(root.querySelectorAll('#brand a.brand__name')).toHaveLength(3);
    expect(root.querySelectorAll('#brand app-brand[data-preview="focus"]')).toHaveLength(1);
  });

  it.each(['login-form', 'register-form'])(
    'Given the %s section, When rendered, Then idle, loading and disabled variants each have their own submit state',
    async (section) => {
      const root = await renderAt(`/dev/ui?section=${section}`);

      const submits = Array.from(root.querySelectorAll(`#${section} button[type="submit"]`)) as HTMLButtonElement[];
      expect(submits).toHaveLength(3);
      expect(submits.filter((button) => button.getAttribute('aria-busy') === 'true')).toHaveLength(1);
      expect(submits.filter((button) => button.disabled).length).toBeGreaterThanOrEqual(2);
    },
  );

  it('Given the view-state-inspector section, When rendered, Then ERROR is pressed and pressing another chip moves it', async () => {
    const root = await renderAt('/dev/ui?section=view-state-inspector');
    const pressed = (): string[] =>
      Array.from(root.querySelectorAll('#view-state-inspector button[aria-pressed="true"]')).map(
        (chip) => chip.textContent?.trim() ?? '',
      );
    expect(pressed()).toEqual(['ERROR']);

    (root.querySelectorAll('#view-state-inspector button.chip__body')[1] as HTMLButtonElement).click();
    TestBed.inject(ApplicationRef).tick();

    expect(pressed()).toEqual(['LOADING']);
  });

  it('Given the dashboard-navbar section, When rendered, Then both tabs are shown with their own current page', async () => {
    const root = await renderAt('/dev/ui?section=dashboard-navbar');

    const navbars = Array.from(root.querySelectorAll('#dashboard-navbar app-dashboard-navbar'));
    expect(navbars).toHaveLength(2);
    const current = navbars.map((navbar) => navbar.querySelector('[aria-current="page"] span')?.textContent?.trim());
    expect(current).toEqual(['Árbol de enlaces', 'Catálogo de temas']);
  });

  it('Given the link-create-form section, When rendered, Then both quota samples show and the exhausted one blocks submit', async () => {
    const root = await renderAt('/dev/ui?section=link-create-form');

    const forms = Array.from(root.querySelectorAll('#link-create-form app-link-create-form'));
    expect(forms).toHaveLength(2);
    expect(forms.map((form) => form.querySelector('app-badge')?.textContent?.trim())).toEqual([
      'Disponibles: 3 enlaces',
      'Disponibles: 0 enlaces',
    ]);
  });

  it('Given the link-item-card section, When rendered, Then every node kind, first and last placement and a paused card show', async () => {
    const root = await renderAt('/dev/ui?section=link-item-card');

    const cards = Array.from(root.querySelectorAll('#link-item-card app-link-item-card'));
    expect(cards.length).toBeGreaterThanOrEqual(5);
    expect(cards[0].querySelector('button[aria-label^="Subir"]')?.hasAttribute('disabled')).toBe(true);
    expect(cards[cards.length - 2].querySelector('button[aria-label^="Bajar"]')?.hasAttribute('disabled')).toBe(true);
    expect(cards[cards.length - 1].textContent).toContain('Pausado');
  });

  it('Given the profile-switcher section, When rendered, Then only the two-profile variant offers a select', async () => {
    const root = await renderAt('/dev/ui?section=profile-switcher-dropdown');

    expect(root.querySelectorAll('#profile-switcher-dropdown app-profile-switcher-dropdown')).toHaveLength(2);
    expect(root.querySelectorAll('#profile-switcher-dropdown select')).toHaveLength(1);
  });

  it('Given the template-selector section, When rendered, Then the basic plan locks premium themes and the pro plan does not', async () => {
    const root = await renderAt('/dev/ui?section=template-selector');

    const selectors = Array.from(root.querySelectorAll('#template-selector app-template-selector'));
    const locked = selectors.map((selector) =>
      Array.from(selector.querySelectorAll('app-template-card button')).filter((button) =>
        button.textContent?.includes('Activar con Pro'),
      ).length,
    );
    expect(locked).toEqual([2, 0]);
  });

  it('Given the public-link-button section, When rendered, Then each theme stage shows five rows with hover and focus previews', async () => {
    const root = await renderAt('/dev/ui?section=public-link-button');

    expect(root.querySelectorAll('#public-link-button .stage--public')).toHaveLength(4);
    expect(root.querySelectorAll('#public-link-button a.row')).toHaveLength(20);
    expect(root.querySelectorAll('#public-link-button app-public-link-button[data-preview="hover"]')).toHaveLength(4);
    expect(root.querySelectorAll('#public-link-button a.row--compact')).toHaveLength(4);
  });

  it('Given the live-device-preview section, When rendered, Then two themed mirrors show inert viewports', async () => {
    const root = await renderAt('/dev/ui?section=live-device-preview');

    const viewports = Array.from(root.querySelectorAll('#live-device-preview [data-ui="phone-viewport"]'));
    expect(viewports).toHaveLength(2);
    expect(viewports.every((viewport) => viewport.hasAttribute('inert'))).toBe(true);
    expect(viewports.map((viewport) => viewport.getAttribute('style'))[0]).not.toBe(viewports[1].getAttribute('style'));
  });

  it('Given the composite-block-renderer section, When rendered, Then every theme stage renders each node kind', async () => {
    const root = await renderAt('/dev/ui?section=composite-block-renderer');

    const stages = Array.from(root.querySelectorAll('#composite-block-renderer .stage--public'));
    expect(stages).toHaveLength(4);
    expect(stages.every((stage) => stage.querySelectorAll('h2').length >= 3)).toBe(true);
    expect(stages.every((stage) => stage.querySelectorAll('a.row--compact').length === 3)).toBe(true);
  });

  it('Given the public-profile-header section, When rendered, Then each theme stage has exactly one h1', async () => {
    const root = await renderAt('/dev/ui?section=public-profile-header');

    const stages = Array.from(root.querySelectorAll('#public-profile-header .stage--public'));
    expect(stages).toHaveLength(4);
    expect(stages.every((stage) => stage.querySelectorAll('h1').length === 1)).toBe(true);
  });

  it('Given the suspended-profile-notice section, When rendered, Then each theme stage offers two links', async () => {
    const root = await renderAt('/dev/ui?section=suspended-profile-notice');

    const stages = Array.from(root.querySelectorAll('#suspended-profile-notice .stage--public'));
    expect(stages).toHaveLength(4);
    expect(stages.every((stage) => stage.querySelectorAll('a').length === 2)).toBe(true);
  });

  it('Given the form-actions section, When rendered, Then four variants show a submit button each', async () => {
    const root = await renderAt('/dev/ui?section=form-actions');

    expect(root.querySelectorAll('#form-actions app-form-actions')).toHaveLength(4);
    expect(root.querySelectorAll('#form-actions button[type="submit"]')).toHaveLength(4);
    expect(root.querySelectorAll('#form-actions button[aria-busy="true"]')).toHaveLength(1);
    expect(root.querySelector('#button')).toBeNull();
  });

  it('Given the password-field section, When rendered, Then four cells exist, one invalid and one with a toggle disabled', async () => {
    const root = await renderAt('/dev/ui?section=password-field');

    expect(root.querySelectorAll('#password-field .cell-field')).toHaveLength(4);
    expect(root.querySelectorAll('#password-field input[aria-invalid="true"]')).toHaveLength(1);
    expect(root.querySelectorAll('#password-field button:disabled')).toHaveLength(1);
  });

  it('Given the password-strength-meter section, When rendered, Then five meters cover levels 0 to 4', async () => {
    const root = await renderAt('/dev/ui?section=password-strength-meter');

    const levels = Array.from(root.querySelectorAll('#password-strength-meter [role="meter"]')).map((meter) =>
      meter.getAttribute('aria-valuenow'),
    );
    expect(levels).toEqual(['0', '1', '2', '3', '4']);
  });

  it('Given the reorder-handle section, When rendered, Then each placement disables the right buttons', async () => {
    const root = await renderAt('/dev/ui?section=reorder-handle');

    const cells = Array.from(root.querySelectorAll('#reorder-handle .cell-field'));
    const disabled = cells.map((cell) => Array.from(cell.querySelectorAll('button')).map((button) => button.disabled));
    expect(disabled).toEqual([
      [false, false],
      [true, false],
      [false, true],
      [true, true],
    ]);
  });

  it('Given the template-card section, When rendered, Then one card per theme shows each availability', async () => {
    const root = await renderAt('/dev/ui?section=template-card');

    const labels = Array.from(root.querySelectorAll('#template-card app-template-card button')).map((button) =>
      button.textContent?.trim(),
    );
    expect(labels).toEqual(['Tema activo', 'Aplicar tema', 'Activar con Pro', 'Activar con Pro']);
  });

  it('Given the tab-list section, When rendered, Then normal, hover and focus tablists are shown', async () => {
    const root = await renderAt('/dev/ui?section=tab-list');

    expect(root.querySelectorAll('#tab-list [role="tablist"]')).toHaveLength(3);
    expect(root.querySelectorAll('#tab-list app-tab-list[data-preview="focus"]')).toHaveLength(1);
  });
});
