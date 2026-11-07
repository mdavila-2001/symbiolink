import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import {
  AccountQuotaSummary,
  UserProfileSummary,
} from '../../../../core/models/bio-link.model';
import { StudioSectionTab } from '../../../../core/models/studio.model';
import { ViewState } from '../../../../core/models/view-state.model';
import { DashboardNavbarComponent } from './dashboard-navbar.component';

const PROFILE: UserProfileSummary = {
  id: 'prf-1',
  accountId: 'acc-1',
  username: 'valeria.arch',
  displayName: 'Valeria Montes',
  roleTitle: 'Arquitecta',
  bio: 'Bio',
  avatarUrl: '/assets/valeria-portrait.svg',
  locationLabel: 'Madrid',
  status: 'ACTIVE',
  activeTemplateId: 'minimal',
  totalViews: 0,
  totalClicks: 0,
};

const QUOTA: AccountQuotaSummary = {
  planCode: 'BASICO',
  usedProfiles: 1,
  maxProfiles: 1,
  usedActiveLinks: 4,
  maxActiveLinks: 5,
  monthlyPriceLabel: '$0.00 / mes',
};

async function render(activeTab: StudioSectionTab = 'LINKS') {
  await TestBed.configureTestingModule({
    imports: [DashboardNavbarComponent],
    providers: [provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(DashboardNavbarComponent);
  fixture.componentRef.setInput('profiles', [PROFILE]);
  fixture.componentRef.setInput('activeProfile', PROFILE);
  fixture.componentRef.setInput('quota', QUOTA);
  fixture.componentRef.setInput('activeTab', activeTab);
  fixture.componentRef.setInput('currentViewState', 'LOADED');
  fixture.componentRef.setInput('catalogSize', 4);
  const tabs: StudioSectionTab[] = [];
  const states: ViewState[] = [];
  fixture.componentInstance.tabSelected.subscribe((tab) => tabs.push(tab));
  fixture.componentInstance.viewStateSelected.subscribe((state) => states.push(state));
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const navItems = Array.from(root.querySelectorAll('button.nav__item'));
  return { root, navItems, tabs, states };
}

describe('DashboardNavbarComponent', () => {
  it('Given activeTab LINKS, When rendered, Then only that nav button has aria-current page', async () => {
    const { navItems } = await render('LINKS');

    expect(navItems.map((item) => item.getAttribute('aria-current'))).toEqual(['page', null]);
  });

  it('Given the themes nav button, When clicked, Then tabSelected emits THEMES', async () => {
    const { navItems, tabs } = await render();
    (navItems[1] as HTMLButtonElement).click();

    expect(tabs).toEqual(['THEMES']);
  });

  it('Given the quota and the catalog size, When rendered, Then the badges read "4/5" and "4"', async () => {
    const { navItems } = await render();
    const details = navItems.map((item) => item.querySelector('app-badge')?.textContent?.trim());

    expect(details).toEqual(['4/5', '4']);
  });

  it('Given the inspector, When the ERROR chip is pressed, Then viewStateSelected emits ERROR', async () => {
    const { root, states } = await render();
    const chip = Array.from(root.querySelectorAll('app-view-state-inspector button')).find(
      (button) => button.textContent?.trim() === 'ERROR',
    );
    (chip as HTMLButtonElement | undefined)?.click();

    expect(states).toEqual(['ERROR']);
  });

  it('Given the active profile, When rendered, Then the footer links to its public page and to /auth', async () => {
    const { root } = await render();
    const hrefs = Array.from(root.querySelectorAll('.sidebar__footer a')).map((anchor) =>
      anchor.getAttribute('href'),
    );

    expect(hrefs).toEqual(['/valeria.arch', '/auth']);
  });

  it('Given the sidebar, When rendered, Then it holds the brand, the switcher and the inspector', async () => {
    const { root } = await render();

    expect(root.querySelector('app-brand')).not.toBeNull();
    expect(root.querySelector('app-profile-switcher-dropdown')).not.toBeNull();
    expect(root.querySelector('app-view-state-inspector')).not.toBeNull();
  });
});
