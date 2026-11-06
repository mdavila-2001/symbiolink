import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ProfileId } from '../../../../core/models/bio-link.model';
import { StudioSectionTab } from '../../../../core/models/studio.model';
import { ViewState } from '../../../../core/models/view-state.model';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { DashboardNavbarComponent } from './dashboard-navbar.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({
    imports: [DashboardNavbarComponent],
    providers: [provideRouter([])],
  }).compileComponents();
  const facade = TestBed.inject(WorkspaceFacadeService);
  const fixture = TestBed.createComponent(DashboardNavbarComponent);
  fixture.componentRef.setInput('profiles', facade.profiles());
  fixture.componentRef.setInput('activeProfile', facade.activeProfile());
  fixture.componentRef.setInput('quota', facade.quota());
  fixture.componentRef.setInput('activeTab', 'LINKS');
  fixture.componentRef.setInput('currentViewState', 'LOADED');
  fixture.componentRef.setInput('catalogSize', 4);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const navButtons = (): HTMLButtonElement[] =>
    Array.from(root.querySelectorAll('nav button')) as HTMLButtonElement[];
  return { fixture, root, facade, navButtons };
}

describe('DashboardNavbarComponent', () => {
  it('Given the studio sections, When rendered, Then two nav items show their counters', async () => {
    const { navButtons, facade } = await render();

    const quota = facade.quota();
    const items = navButtons().map((button) => [
      button.querySelector('span')?.textContent?.trim(),
      button.querySelector('app-badge')?.textContent?.trim(),
    ]);
    expect(items).toEqual([
      ['Árbol de enlaces', `${quota.usedActiveLinks}/${quota.maxActiveLinks}`],
      ['Catálogo de temas', '4'],
    ]);
  });

  it('Given activeTab THEMES, When rendered, Then only that item is the current page', async () => {
    const { navButtons } = await render({ activeTab: 'THEMES' });

    const current = navButtons().map((button) => button.getAttribute('aria-current'));
    expect(current).toEqual([null, 'page']);
  });

  it('Given a nav item, When it is clicked, Then tabSelected emits its section', async () => {
    const { fixture, navButtons } = await render();
    const emitted: StudioSectionTab[] = [];
    fixture.componentInstance.tabSelected.subscribe((tab) => emitted.push(tab));

    navButtons()[1].click();

    expect(emitted).toEqual(['THEMES']);
  });

  it('Given the sidebar, When rendered, Then the brand links to the dashboard', async () => {
    const { root } = await render();

    expect(root.querySelector('app-brand a')?.getAttribute('href')).toBe('/dashboard');
  });

  it('Given the active profile, When rendered, Then the footer links to the public page and to onboarding', async () => {
    const { root, facade } = await render();

    const links = Array.from(root.querySelectorAll('app-link-button a')).map((link) => link.getAttribute('href'));
    expect(links).toEqual([`/${facade.activeProfile().username}`, '/auth']);
    expect(root.querySelectorAll('app-link-button[data-layout="block"]')).toHaveLength(2);
  });

  it('Given the inspector, When a state chip is clicked, Then viewStateSelected re-emits it', async () => {
    const { fixture, root } = await render();
    const emitted: ViewState[] = [];
    fixture.componentInstance.viewStateSelected.subscribe((state) => emitted.push(state));

    (root.querySelectorAll('app-view-state-inspector button.chip__body')[2] as HTMLButtonElement).click();

    expect(emitted).toEqual(['EMPTY']);
  });

  it('Given the profile switcher, When a second profile is requested, Then createProfileRequested re-emits', async () => {
    const { fixture, root } = await render();
    let emitted = 0;
    fixture.componentInstance.createProfileRequested.subscribe(() => (emitted += 1));

    const create = Array.from(root.querySelectorAll('app-profile-switcher-dropdown button')).find((button) =>
      button.textContent?.includes('Crear segundo perfil'),
    );
    (create as HTMLButtonElement).click();

    expect(emitted).toBe(1);
  });

  it('Given the profile switcher, When another profile is picked, Then profileSelected re-emits its id', async () => {
    const { fixture, root, facade } = await render();
    const first = facade.activeProfile();
    fixture.componentRef.setInput('profiles', [first, { ...first, id: 'prf-2', username: 'segundo', displayName: 'Segundo' }]);
    fixture.detectChanges();
    const emitted: ProfileId[] = [];
    fixture.componentInstance.profileSelected.subscribe((id) => emitted.push(id));

    const select = root.querySelector('app-profile-switcher-dropdown select') as HTMLSelectElement;
    select.value = 'prf-2';
    select.dispatchEvent(new Event('change'));

    expect(emitted).toEqual(['prf-2']);
  });
});
