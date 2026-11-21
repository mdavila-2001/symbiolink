import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import type { UserProfileSummary } from '../../../../core/models/bio-link.model';
import { StudioInspectorComponent } from './studio-inspector.component';

const PROFILE: UserProfileSummary = {
  id: 'prf-1',
  accountId: 'acc-1',
  username: 'ana_dev',
  displayName: 'Ana Dev',
  roleTitle: 'Arq',
  bio: 'Sistemas distribuidos',
  avatarUrl: '/assets/valeria-portrait.svg',
  locationLabel: 'Madrid',
  status: 'ACTIVE',
  activeTemplateId: 'minimal',
  totalViews: 0,
  totalClicks: 0,
};

describe('StudioInspectorComponent', () => {
  it('Given no selection, When rendered, Then quick starter cards jump to editor sections', async () => {
    await TestBed.configureTestingModule({
      imports: [StudioInspectorComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(StudioInspectorComponent);
    const navSpy = vi.fn();
    fixture.componentRef.setInput('profile', PROFILE);
    fixture.componentInstance.openSectionRequested.subscribe(navSpy);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelectorAll('.starter-card')).toHaveLength(5);
    const blocksBtn = Array.from(root.querySelectorAll('.starter-card')).find((el) =>
      el.textContent?.includes('Separador'),
    ) as HTMLButtonElement | undefined;
    blocksBtn?.click();
    expect(navSpy).toHaveBeenCalledWith('BLOCKS');
  });
});
