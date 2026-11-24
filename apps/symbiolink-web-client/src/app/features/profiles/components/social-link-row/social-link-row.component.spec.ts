import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SocialLinkDto } from '../../../../core/models/profile-api.model';
import { SocialLinkRowComponent } from './social-link-row.component';

const LINK: SocialLinkDto = {
  id: 'soc-uuid-1',
  platform: 'github',
  sourceCode: 'github',
  url: 'https://github.com/alice',
};

describe('SocialLinkRowComponent', () => {
  let fixture: ComponentFixture<SocialLinkRowComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SocialLinkRowComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(SocialLinkRowComponent);
    fixture.componentRef.setInput('item', LINK);
    fixture.componentRef.setInput('sourceName', 'GitHub');
    fixture.componentRef.setInput('iconKey', 'github');
    fixture.detectChanges();
  });

  it('Given Editar pressed and valid HTTPS URL entered, When confirmed, Then urlUpdated emits trimmed URL', () => {
    const emitSpy = vi.spyOn(fixture.componentInstance.urlUpdated, 'emit');
    const root = fixture.nativeElement as HTMLElement;

    (root.querySelector('button[aria-label="Editar URL de GitHub"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const input = root.querySelector('input[type="url"]') as HTMLInputElement;
    input.value = '  https://github.com/alice-new  ';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (root.querySelector('form.social-item__edit') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(emitSpy).toHaveBeenCalledWith('https://github.com/alice-new');
    expect(root.querySelector('form.social-item__edit')).toBeNull();
  });

  it('Given invalid http:// URL during inline edit, When confirmed, Then error shows and urlUpdated does not emit', () => {
    const emitSpy = vi.spyOn(fixture.componentInstance.urlUpdated, 'emit');
    const root = fixture.nativeElement as HTMLElement;

    (root.querySelector('button[aria-label="Editar URL de GitHub"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    const input = root.querySelector('input[type="url"]') as HTMLInputElement;
    input.value = 'http://insecure.example.com';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (root.querySelector('form.social-item__edit') as HTMLFormElement).dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(emitSpy).not.toHaveBeenCalled();
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('https://');
  });
});
