import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ProfileId, UserProfileSummary } from '../../../../core/models/bio-link.model';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { ProfileSwitcherDropdownComponent } from './profile-switcher-dropdown.component';

async function render(extra: readonly Partial<UserProfileSummary>[] = [], active: Partial<UserProfileSummary> = {}) {
  await TestBed.configureTestingModule({ imports: [ProfileSwitcherDropdownComponent] }).compileComponents();
  const facade = TestBed.inject(WorkspaceFacadeService);
  const activeProfile: UserProfileSummary = { ...facade.activeProfile(), ...active };
  const profiles = [activeProfile, ...extra.map((profile) => ({ ...activeProfile, ...profile }))];
  const fixture = TestBed.createComponent(ProfileSwitcherDropdownComponent);
  fixture.componentRef.setInput('profiles', profiles);
  fixture.componentRef.setInput('activeProfile', activeProfile);
  fixture.componentRef.setInput('quota', facade.quota());
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  return { fixture, root, facade, activeProfile };
}

describe('ProfileSwitcherDropdownComponent', () => {
  it('Given the active profile, When rendered, Then it shows its name and its public address', async () => {
    const { root, activeProfile } = await render();

    expect(root.textContent).toContain(activeProfile.displayName);
    expect(root.textContent).toContain(`symbiolink.io/${activeProfile.username}`);
  });

  it.each([
    ['ACTIVE', 'Activo'],
    ['SUSPENDED', 'Suspendido'],
  ] as const)('Given a %s profile, When rendered, Then the status chip reads "%s"', async (status, label) => {
    const { root } = await render([], { status });

    expect(root.querySelector('app-chip')?.textContent?.trim()).toBe(label);
  });

  it('Given the account quota, When rendered, Then used and maximum profiles are shown', async () => {
    const { root, facade } = await render();

    const quota = facade.quota();
    expect(root.querySelector('.switcher__count')?.textContent?.trim()).toBe(`${quota.usedProfiles} / ${quota.maxProfiles}`);
  });

  it('Given a single profile, When rendered, Then there is no select', async () => {
    const { root } = await render();

    expect(root.querySelector('select')).toBeNull();
  });

  it('Given two profiles, When another one is picked, Then profileSelected emits its id', async () => {
    const { fixture, root } = await render([{ id: 'prf-2', username: 'segundo', displayName: 'Segundo' }]);
    const emitted: ProfileId[] = [];
    fixture.componentInstance.profileSelected.subscribe((id) => emitted.push(id));

    const select = root.querySelector('select') as HTMLSelectElement;
    select.value = 'prf-2';
    select.dispatchEvent(new Event('change'));

    expect(emitted).toEqual(['prf-2']);
    expect(Array.from(select.options).some((option) => option.textContent?.includes('Segundo (@segundo)'))).toBe(true);
  });

  it('Given the create button, When pressed, Then createProfileRequested emits', async () => {
    const { fixture, root } = await render();
    let emitted = 0;
    fixture.componentInstance.createProfileRequested.subscribe(() => (emitted += 1));

    const create = Array.from(root.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Crear segundo perfil'),
    );
    (create as HTMLButtonElement).click();

    expect(emitted).toBe(1);
  });
});
