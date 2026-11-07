import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { describe, expect, it } from 'vitest';
import {
  SHOWCASE_GROUPS,
  SHOWCASE_SECTIONS,
  UiShowcasePageComponent,
} from './ui-showcase-page.component';

/** La galería completa monta decenas de componentes: se le da más margen que el límite por defecto. */
const FULL_PAGE_TIMEOUT_MS = 30_000;

async function renderAt(url: string): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [provideRouter([{ path: 'dev/ui', component: UiShowcasePageComponent }])],
  });
  const harness = await RouterTestingHarness.create();
  await harness.navigateByUrl(url, UiShowcasePageComponent);
  harness.detectChanges();
  return harness.routeNativeElement as HTMLElement;
}

describe('UiShowcasePageComponent', () => {
  it(
    'Given no section param, When rendered, Then every atom section is present',
    async () => {
      const root = await renderAt('/dev/ui');

      expect(root.querySelector('#button')).not.toBeNull();
      expect(root.querySelector('#spinner')).not.toBeNull();
    },
    FULL_PAGE_TIMEOUT_MS,
  );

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
    expect(
      root.querySelectorAll('#button app-button[data-preview="hover"]').length,
    ).toBeGreaterThan(0);
  });

  it('Given the badge section, When rendered, Then each tone shows a count, an overflow and a label', async () => {
    const root = await renderAt('/dev/ui?section=badge');

    const texts = Array.from(root.querySelectorAll('#badge app-badge')).map((b) =>
      b.textContent?.trim(),
    );
    expect(texts.filter((text) => text === '99+')).toHaveLength(5);
    expect(texts.filter((text) => text === 'Nuevo')).toHaveLength(5);
  });

  it('Given the chip section, When rendered, Then every tone covers static, selected, removable, loading and disabled', async () => {
    const root = await renderAt('/dev/ui?section=chip');

    const rows = root.querySelectorAll('#chip tbody tr');
    expect(rows).toHaveLength(5);
    expect(
      root.querySelectorAll('#chip button[aria-pressed="true"]').length,
    ).toBeGreaterThanOrEqual(5);
    expect(root.querySelectorAll('#chip .chip__remove').length).toBeGreaterThanOrEqual(5);
    expect(root.querySelectorAll('#chip [aria-busy="true"]').length).toBeGreaterThanOrEqual(5);
  });

  it.each(['text-input', 'number-input', 'textarea', 'select', 'phone-input'])(
    'Given the %s section, When rendered, Then six state cells exist and the invalid one shows its message',
    async (section) => {
      const root = await renderAt(`/dev/ui?section=${section}`);

      expect(root.querySelectorAll(`#${section} .cell-field`)).toHaveLength(6);
      expect(root.querySelectorAll(`#${section} [aria-invalid="true"]`)).toHaveLength(1);
      expect(root.querySelector(`#${section} [role="alert"]`)?.textContent).toContain(
        'Mensaje de ejemplo',
      );
      expect(root.querySelectorAll(`#${section} [data-preview="focus"]`)).toHaveLength(1);
    },
  );

  it.each([
    ['checkbox', 7],
    ['radio-group', 5],
    ['switch', 7],
  ])(
    'Given the %s section, When rendered, Then %i state cells exist with one invalid or busy and one focus preview',
    async (section, cells) => {
      const root = await renderAt(`/dev/ui?section=${section}`);

      expect(root.querySelectorAll(`#${section} .cell-field`)).toHaveLength(cells);
      expect(root.querySelectorAll(`#${section} [data-preview="focus"]`)).toHaveLength(1);
      const flagged = root.querySelectorAll(
        `#${section} [aria-invalid="true"], #${section} [aria-busy="true"]`,
      );
      expect(flagged.length).toBeGreaterThanOrEqual(1);
    },
  );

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

  it('Given the tab-list section, When rendered, Then normal, hover and focus tablists are shown', async () => {
    const root = await renderAt('/dev/ui?section=tab-list');

    expect(root.querySelectorAll('#tab-list [role="tablist"]')).toHaveLength(3);
    expect(root.querySelectorAll('#tab-list app-tab-list[data-preview="focus"]')).toHaveLength(1);
  });

  it(
    'Given no section param, When rendered, Then each level heading is listed in the nav',
    async () => {
      const root = await renderAt('/dev/ui');
      const labels = Array.from(root.querySelectorAll('.showcase__group-label')).map((el) =>
        el.textContent?.trim(),
      );

      expect(labels).toEqual(SHOWCASE_GROUPS.map((group) => group.label));
    },
    FULL_PAGE_TIMEOUT_MS,
  );

  it.each(SHOWCASE_SECTIONS)(
    'Given ?section=%s, When rendered, Then only that section renders',
    async (section) => {
      const root = await renderAt(`/dev/ui?section=${section}`);
      const rendered = Array.from(root.querySelectorAll('section.showcase__section')).map(
        (el) => el.id,
      );

      expect(rendered).toEqual([section]);
    },
  );

  it('Given the link-button section, When rendered, Then every cell is a real anchor', async () => {
    const root = await renderAt('/dev/ui?section=link-button');

    expect(root.querySelectorAll('#link-button a[href]').length).toBeGreaterThanOrEqual(17);
  });

  it('Given the avatar section, When rendered, Then both sizes render', async () => {
    const root = await renderAt('/dev/ui?section=avatar');

    expect(root.querySelector('#avatar .avatar--sm')).not.toBeNull();
    expect(root.querySelector('#avatar .avatar--lg')).not.toBeNull();
  });
});
