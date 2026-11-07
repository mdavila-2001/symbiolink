import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  AccountQuotaSummary,
  ProfileId,
  UserProfileSummary,
} from '../../../../core/models/bio-link.model';
import { ProfileSwitcherDropdownComponent } from './profile-switcher-dropdown.component';

function profile(id: string, username: string, displayName: string): UserProfileSummary {
  return {
    id,
    accountId: 'acc-1',
    username,
    displayName,
    roleTitle: 'Arquitecta',
    bio: 'Bio',
    avatarUrl: '/assets/valeria-portrait.svg',
    locationLabel: 'Madrid',
    status: 'ACTIVE',
    activeTemplateId: 'minimal',
    totalViews: 0,
    totalClicks: 0,
  };
}

const VALERIA = profile('prf-1', 'valeria.arch', 'Valeria Montes');
const MARCA = profile('prf-2', 'valeria.studio', 'Valeria Studio');

const QUOTA: AccountQuotaSummary = {
  planCode: 'BASICO',
  usedProfiles: 1,
  maxProfiles: 1,
  usedActiveLinks: 4,
  maxActiveLinks: 5,
  monthlyPriceLabel: '$0.00 / mes',
};

async function render(profiles: readonly UserProfileSummary[]) {
  await TestBed.configureTestingModule({
    imports: [ProfileSwitcherDropdownComponent],
  }).compileComponents();
  const fixture = TestBed.createComponent(ProfileSwitcherDropdownComponent);
  fixture.componentRef.setInput('profiles', profiles);
  fixture.componentRef.setInput('activeProfile', VALERIA);
  fixture.componentRef.setInput('quota', QUOTA);
  const selected: ProfileId[] = [];
  const created: true[] = [];
  fixture.componentInstance.profileSelected.subscribe((id) => selected.push(id));
  fixture.componentInstance.createProfileRequested.subscribe(() => created.push(true));
  fixture.detectChanges();
  return { root: fixture.nativeElement as HTMLElement, selected, created };
}

describe('ProfileSwitcherDropdownComponent', () => {
  it('Given one profile, When rendered, Then no select is rendered', async () => {
    const { root } = await render([VALERIA]);

    expect(root.querySelector('select')).toBeNull();
  });

  it('Given two profiles, When the select changes, Then profileSelected emits the chosen id', async () => {
    const { root, selected } = await render([VALERIA, MARCA]);
    const select = root.querySelector('select');
    if (!(select instanceof HTMLSelectElement)) {
      throw new Error('app-profile-switcher-dropdown did not render a select');
    }
    select.value = 'prf-2';
    select.dispatchEvent(new Event('change'));

    expect(selected).toEqual(['prf-2']);
  });

  it('Given the quota, When rendered, Then it shows "1 / 1" next to the profile count label', async () => {
    const { root } = await render([VALERIA]);

    expect(root.querySelector('.switcher__quota')?.textContent).toContain('Perfiles en cuenta');
    expect(root.querySelector('.switcher__quota strong')?.textContent?.trim()).toBe('1 / 1');
  });

  it('Given the active profile, When rendered, Then its name, public label and Activo badge show', async () => {
    const { root } = await render([VALERIA]);

    expect(root.querySelector('.switcher__name')?.textContent?.trim()).toBe('Valeria Montes');
    expect(root.querySelector('.switcher__url')?.textContent?.trim()).toBe(
      'symbiolink.io/valeria.arch',
    );
    expect(root.querySelector('app-badge')?.textContent?.trim()).toBe('Activo');
  });

  it('Given the create button, When pressed, Then createProfileRequested emits', async () => {
    const { root, created } = await render([VALERIA]);
    root.querySelector('button')?.click();

    expect(created).toHaveLength(1);
  });
});
