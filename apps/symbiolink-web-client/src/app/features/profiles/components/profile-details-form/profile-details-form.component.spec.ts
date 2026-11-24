import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UserProfileSummary } from '../../../../core/models/bio-link.model';
import { ProfileDetailsFormComponent } from './profile-details-form.component';

const PROFILE: UserProfileSummary = {
  id: 'prf-1',
  accountId: 'acc-1',
  username: 'ana_dev',
  displayName: 'Ana Dev',
  roleTitle: 'Creador',
  bio: 'Bio inicial',
  avatarUrl: '/assets/valeria-portrait.svg',
  locationLabel: 'Madrid',
  status: 'ACTIVE',
  activeTemplateId: 'minimal',
  totalViews: 0,
  totalClicks: 0,
};

describe('ProfileDetailsFormComponent', () => {
  let fixture: ComponentFixture<ProfileDetailsFormComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ProfileDetailsFormComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(ProfileDetailsFormComponent);
    fixture.componentRef.setInput('profile', PROFILE);
    fixture.detectChanges();
  });

  it('Given edited displayName and bio, When submitted, Then detailsSaved emits trimmed payload', () => {
    const emitSpy = vi.spyOn(fixture.componentInstance.detailsSaved, 'emit');
    const nameInput = fixture.nativeElement.querySelector('#profile-display-name') as HTMLInputElement;
    const bioTextarea = fixture.nativeElement.querySelector('#profile-bio-input') as HTMLTextAreaElement;

    nameInput.value = '  Ana Updated  ';
    nameInput.dispatchEvent(new Event('input'));
    bioTextarea.value = '  Nueva bio profesional  ';
    bioTextarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('form.details-form') as HTMLFormElement).dispatchEvent(
      new Event('submit'),
    );

    expect(emitSpy).toHaveBeenCalledWith({
      displayName: 'Ana Updated',
      bio: 'Nueva bio profesional',
    });
  });

  it('Given blank displayName, When submitted, Then validation message prevents emitting', () => {
    const emitSpy = vi.spyOn(fixture.componentInstance.detailsSaved, 'emit');
    const nameInput = fixture.nativeElement.querySelector('#profile-display-name') as HTMLInputElement;

    nameInput.value = '   ';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('form.details-form') as HTMLFormElement).dispatchEvent(
      new Event('submit'),
    );
    fixture.detectChanges();

    expect(emitSpy).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('obligatorio');
  });

  it('Given edited fields, When Descartar is pressed, Then fields revert to persisted profile values', () => {
    const root = fixture.nativeElement as HTMLElement;
    const nameInput = root.querySelector('#profile-display-name') as HTMLInputElement;
    nameInput.value = 'Nombre Temporal';
    nameInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(root.textContent).toContain('Cambios sin guardar');
    const discardBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Descartar'),
    ) as HTMLButtonElement | undefined;
    discardBtn?.click();
    fixture.detectChanges();

    expect(nameInput.value).toBe('Ana Dev');
    expect(root.textContent).toContain('Sincronizado');
  });
});
