import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CATALOG_LINK_SOURCES } from '../../../../core/models/profile-api.model';
import { AdminLinkSourcesTabComponent } from './admin-link-sources-tab.component';

describe('AdminLinkSourcesTabComponent', () => {
  it('Given catalog sources, When filtering by Portafolio and toggling active status, Then filtered row shows and updateRequested emits', async () => {
    await TestBed.configureTestingModule({ imports: [AdminLinkSourcesTabComponent] }).compileComponents();
    const fixture = TestBed.createComponent(AdminLinkSourcesTabComponent);
    fixture.componentRef.setInput('sources', DEFAULT_CATALOG_LINK_SOURCES);
    const updateSpy = vi.spyOn(fixture.componentInstance.updateRequested, 'emit');
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const filter = root.querySelector('#admin-sources-filter') as HTMLInputElement;
    filter.value = 'Portafolio';
    filter.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const rows = root.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(1);
    const toggleBtn = rows[0].querySelector('button') as HTMLButtonElement;
    toggleBtn.click();

    expect(updateSpy).toHaveBeenCalledWith({
      id: 'seed-portfolio',
      request: { active: false },
    });
  });

  it('Given Nueva fuente form submitted, When valid payload filled, Then createRequested emits', async () => {
    await TestBed.configureTestingModule({ imports: [AdminLinkSourcesTabComponent] }).compileComponents();
    const fixture = TestBed.createComponent(AdminLinkSourcesTabComponent);
    fixture.componentRef.setInput('sources', []);
    const createSpy = vi.spyOn(fixture.componentInstance.createRequested, 'emit');
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const openBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Nueva fuente'),
    ) as HTMLButtonElement;
    openBtn.click();
    fixture.detectChanges();

    const code = root.querySelector('#admin-source-code') as HTMLInputElement;
    code.value = 'substack';
    code.dispatchEvent(new Event('input'));
    const name = root.querySelector('#admin-source-name') as HTMLInputElement;
    name.value = 'Substack';
    name.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    root.querySelector('form.create-panel')?.dispatchEvent(new Event('submit', { cancelable: true }));

    expect(createSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'substack',
        name: 'Substack',
        iconKey: 'briefcase',
      }),
    );
  });
});
