import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { AccountQuotaSummary, UserProfileSummary } from '../../../../core/models/bio-link.model';
import { StudioSectionTab } from '../../../../core/models/studio.model';
import { PlanCode } from '../../../../core/models/view-state.model';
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

async function render(activeTab: StudioSectionTab = 'LINKS', quota: AccountQuotaSummary = QUOTA) {
  await TestBed.configureTestingModule({
    imports: [DashboardNavbarComponent],
    providers: [provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(DashboardNavbarComponent);
  fixture.componentRef.setInput('profiles', [PROFILE]);
  fixture.componentRef.setInput('activeProfile', PROFILE);
  fixture.componentRef.setInput('quota', quota);
  fixture.componentRef.setInput('activeTab', activeTab);
  fixture.componentRef.setInput('catalogSize', 4);
  const tabs: StudioSectionTab[] = [];
  const plans: PlanCode[] = [];
  let logouts = 0;
  let manageSubscriptions = 0;
  fixture.componentInstance.tabSelected.subscribe((tab) => tabs.push(tab));
  fixture.componentInstance.planChangeRequested.subscribe((plan) => plans.push(plan));
  fixture.componentInstance.manageSubscriptionRequested.subscribe(() => (manageSubscriptions += 1));
  fixture.componentInstance.logoutRequested.subscribe(() => (logouts += 1));
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const navItems = Array.from(root.querySelectorAll('button.nav__item'));
  return { root, navItems, tabs, plans, logouts: () => logouts, manageSubscriptions: () => manageSubscriptions };
}

describe('DashboardNavbarComponent', () => {
  it('Given activeTab LINKS, When rendered, Then only that nav button has aria-current page', async () => {
    const { navItems } = await render('LINKS');

    expect(navItems.map((item) => item.getAttribute('aria-current'))).toEqual([
      'page',
      null,
      null,
      null,
      null,
    ]);
  });

  it('Given the themes and blocks nav buttons, When clicked, Then tabSelected emits the corresponding tab', async () => {
    const { navItems, tabs } = await render();
    (navItems[1] as HTMLButtonElement).click();
    (navItems[2] as HTMLButtonElement).click();
    (navItems[3] as HTMLButtonElement).click();

    expect(tabs).toEqual(['BLOCKS', 'THEMES', 'DESIGN']);
  });

  it('Given the quota and the catalog size, When rendered, Then the badges read "4/5", "0", "4", "PRO", and "0/8"', async () => {
    const { navItems } = await render();
    const details = navItems.map((item) => item.querySelector('app-badge')?.textContent?.trim());

    expect(details).toEqual(['4/5', '0', '4', 'PRO', '0/8']);
  });

  it('Given the unlimited Pro quota, When rendered, Then the links badge shows the infinity sign', async () => {
    const { navItems } = await render('LINKS', { ...QUOTA, planCode: 'PRO', maxActiveLinks: Number.POSITIVE_INFINITY });

    expect(navItems[0].querySelector('app-badge')?.textContent?.trim()).toBe('4/∞');
  });

  function footerButton(root: HTMLElement, label: string): HTMLButtonElement {
    const found = Array.from(root.querySelectorAll('.sidebar__footer button')).find((button) =>
      button.textContent?.includes(label),
    );
    if (found === undefined) {
      throw new Error(`No footer button "${label}"`);
    }
    return found as HTMLButtonElement;
  }

  it('Given the Basic plan, When the plan button is pressed, Then planChangeRequested emits PRO', async () => {
    const { root, plans } = await render();

    footerButton(root, 'Pasar al Plan Pro').click();

    expect(plans).toEqual(['PRO']);
  });

  it('Given the Pro plan, When the plan button is pressed, Then planChangeRequested emits BASICO', async () => {
    const { root, plans } = await render('LINKS', { ...QUOTA, planCode: 'PRO' });

    footerButton(root, 'Volver al Plan Básico').click();

    expect(plans).toEqual(['BASICO']);
  });

  it('Given a non-Ultra plan, When Pasar a Plan Ultra is pressed, Then planChangeRequested emits ULTRA', async () => {
    const { root, plans } = await render('LINKS', QUOTA);

    footerButton(root, 'Pasar a Plan Ultra').click();

    expect(plans).toEqual(['ULTRA']);
  });

  it('Given the footer, When "Ciclo de vida y reembolsos" is pressed, Then manageSubscriptionRequested emits', async () => {
    const { root, manageSubscriptions } = await render();

    footerButton(root, 'Ciclo de vida y reembolsos').click();

    expect(manageSubscriptions()).toBe(1);
  });

  it('Given the footer, When "Cerrar sesión" is pressed, Then logoutRequested emits', async () => {
    const { root, logouts } = await render();

    footerButton(root, 'Cerrar sesión').click();

    expect(logouts()).toBe(1);
  });

  it('Given the active profile, When rendered as non-admin, Then the footer links to /dashboard/stats and its public page', async () => {
    const { root } = await render();
    const hrefs = Array.from(root.querySelectorAll('.sidebar__footer a')).map((anchor) =>
      anchor.getAttribute('href'),
    );

    expect(hrefs).toEqual(['/dashboard/stats', '/valeria.arch']);
  });

  it('Given an admin user, When isAdmin is true, Then the footer includes a link to /admin', async () => {
    await TestBed.configureTestingModule({
      imports: [DashboardNavbarComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(DashboardNavbarComponent);
    fixture.componentRef.setInput('profiles', [PROFILE]);
    fixture.componentRef.setInput('activeProfile', PROFILE);
    fixture.componentRef.setInput('quota', QUOTA);
    fixture.componentRef.setInput('activeTab', 'LINKS');
    fixture.componentRef.setInput('catalogSize', 4);
    fixture.componentRef.setInput('isAdmin', true);
    fixture.detectChanges();

    const hrefs = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.sidebar__footer a')).map(
      (anchor) => anchor.getAttribute('href'),
    );
    expect(hrefs).toContain('/admin');
  });

  it('Given the sidebar, When rendered, Then it holds the brand and the switcher', async () => {
    const { root } = await render();

    expect(root.querySelector('app-brand')).not.toBeNull();
    expect(root.querySelector('app-profile-switcher-dropdown')).not.toBeNull();
  });
});
