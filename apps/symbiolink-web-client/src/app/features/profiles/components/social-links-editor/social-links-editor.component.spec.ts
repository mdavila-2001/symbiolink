import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SocialLinkDto } from '../../../../core/models/profile-api.model';
import { SocialLinksEditorComponent } from './social-links-editor.component';

describe('SocialLinksEditorComponent', () => {
  let fixture: ComponentFixture<SocialLinksEditorComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SocialLinksEditorComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(SocialLinksEditorComponent);
    fixture.componentRef.setInput('socialLinks', [
      { platform: 'github', url: 'https://github.com/alice' },
      { platform: 'x', url: 'https://x.com/alice' },
    ]);
    fixture.detectChanges();
  });

  it('Given searchable source picker and valid HTTPS URL, When Snapchat chosen and Añadir red clicked, Then socialLinksSaved emits ordered items', () => {
    const emitSpy = vi.spyOn(fixture.componentInstance.socialLinksSaved, 'emit');
    const root = fixture.nativeElement as HTMLElement;

    const searchInput = root.querySelector('#social-source-search') as HTMLInputElement;
    searchInput.value = 'Snapchat';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const snapBtn = root.querySelector('button.picker__card') as HTMLButtonElement;
    snapBtn.click();
    fixture.detectChanges();

    const urlInput = root.querySelector('#social-url-input') as HTMLInputElement;
    urlInput.value = 'https://snapchat.com/add/alice';
    urlInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const addBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Añadir red'),
    ) as HTMLButtonElement;
    addBtn.click();
    fixture.detectChanges();

    const saveBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Guardar redes sociales'),
    ) as HTMLButtonElement;
    saveBtn.click();

    expect(emitSpy).toHaveBeenCalledWith([
      { platform: 'github', sourceCode: 'github', url: 'https://github.com/alice' },
      { platform: 'x', sourceCode: 'x', url: 'https://x.com/alice' },
      { platform: 'snapchat', sourceCode: 'snapchat', url: 'https://snapchat.com/add/alice' },
    ]);
  });

  it('Given http:// URL, When Añadir red is clicked, Then inline HTTPS validation prevents adding', () => {
    const urlInput = fixture.nativeElement.querySelector('#social-url-input') as HTMLInputElement;
    urlInput.value = 'http://github.com/insecure';
    urlInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const addBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Añadir red')) as HTMLButtonElement;
    addBtn.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('https://');
    expect(fixture.nativeElement.querySelectorAll('.social-item')).toHaveLength(2);
  });

  it('Given reorder controls, When Subir is clicked on second item, Then item order swaps cleanly', () => {
    const saved: SocialLinkDto[][] = [];
    fixture.componentInstance.socialLinksSaved.subscribe((items) => saved.push([...items]));

    const moveUpSecond = fixture.nativeElement.querySelector(
      'button[aria-label="Subir X (Twitter)"]',
    ) as HTMLButtonElement;
    moveUpSecond.click();
    fixture.detectChanges();

    const saveBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Guardar redes sociales')) as HTMLButtonElement;
    saveBtn.click();

    expect(saved[0].map((item) => item.platform)).toEqual(['x', 'github']);
  });

  it('Given an item with id, When edited inline and saved, Then item.id is preserved in emitted payload', () => {
    fixture.componentRef.setInput('socialLinks', [
      { id: 'soc-uuid-99', platform: 'github', sourceCode: 'github', url: 'https://github.com/alice' },
    ]);
    fixture.detectChanges();

    const saved: SocialLinkDto[][] = [];
    fixture.componentInstance.socialLinksSaved.subscribe((items) => saved.push([...items]));
    const root = fixture.nativeElement as HTMLElement;

    (root.querySelector('button[aria-label="Editar URL de GitHub"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const editInput = root.querySelector('form.social-item__edit input[type="url"]') as HTMLInputElement;
    editInput.value = 'https://github.com/alice-v2';
    editInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (root.querySelector('form.social-item__edit') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const saveBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Guardar redes sociales'),
    ) as HTMLButtonElement;
    saveBtn.click();

    expect(saved[0]).toEqual([
      {
        id: 'soc-uuid-99',
        platform: 'github',
        sourceCode: 'github',
        url: 'https://github.com/alice-v2',
      },
    ]);
  });
});
