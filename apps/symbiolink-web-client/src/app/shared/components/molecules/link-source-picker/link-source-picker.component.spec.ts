import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_CATALOG_LINK_SOURCES } from '../../../../core/models/profile-api.model';
import { LinkSourcePickerComponent } from './link-source-picker.component';

describe('LinkSourcePickerComponent', () => {
  it('Given sources list, When filtering by search query and picking Portafolio, Then sourceSelected emits briefcase source', async () => {
    await TestBed.configureTestingModule({ imports: [LinkSourcePickerComponent] }).compileComponents();
    const fixture = TestBed.createComponent(LinkSourcePickerComponent);
    fixture.componentRef.setInput('sources', DEFAULT_CATALOG_LINK_SOURCES);
    const spy = vi.spyOn(fixture.componentInstance.sourceSelected, 'emit');
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const searchInput = root.querySelector('#link-source-search') as HTMLInputElement;
    searchInput.value = 'Portafolio';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const cards = root.querySelectorAll('button.picker__card');
    expect(cards).toHaveLength(1);
    (cards[0] as HTMLButtonElement).click();

    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({
        code: 'portfolio',
        iconKey: 'briefcase',
      }),
    );
  });

  it('Given category pill clicked, When DESIGN selected, Then only design sources remain', async () => {
    await TestBed.configureTestingModule({ imports: [LinkSourcePickerComponent] }).compileComponents();
    const fixture = TestBed.createComponent(LinkSourcePickerComponent);
    fixture.componentRef.setInput('sources', DEFAULT_CATALOG_LINK_SOURCES);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const designPill = Array.from(root.querySelectorAll<HTMLButtonElement>('button.picker__pill')).find(
      (btn) => btn.textContent?.includes('Diseño'),
    );
    designPill?.click();
    fixture.detectChanges();

    const names = Array.from(root.querySelectorAll('.picker__card-name')).map((el) =>
      el.textContent?.trim(),
    );
    expect(names).toEqual(['Behance', 'Dribbble']);
  });
});
