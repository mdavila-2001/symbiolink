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

describe('UiShowcasePageComponent', () => {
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
});
