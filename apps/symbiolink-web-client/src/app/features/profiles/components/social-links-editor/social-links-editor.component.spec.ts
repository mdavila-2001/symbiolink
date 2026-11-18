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

  it('Given valid HTTPS URL, When Añadir red and Guardar redes sociales run, Then socialLinksSaved emits ordered items', () => {
    const emitSpy = vi.spyOn(fixture.componentInstance.socialLinksSaved, 'emit');

    const urlInput = fixture.nativeElement.querySelector('#social-url-input') as HTMLInputElement;
    urlInput.value = 'https://youtube.com/@alice';
    urlInput.dispatchEvent(new Event('input'));
    const platformSelect = fixture.nativeElement.querySelector('#social-platform-select') as HTMLSelectElement;
    platformSelect.value = 'youtube';
    platformSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const addBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Añadir red')) as HTMLButtonElement;
    addBtn.click();
    fixture.detectChanges();

    const saveBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Guardar redes sociales')) as HTMLButtonElement;
    saveBtn.click();

    expect(emitSpy).toHaveBeenCalledWith([
      { platform: 'github', url: 'https://github.com/alice' },
      { platform: 'x', url: 'https://x.com/alice' },
      { platform: 'youtube', url: 'https://youtube.com/@alice' },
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
});
