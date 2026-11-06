import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { ViewState } from '../../../../core/models/view-state.model';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { PublicProfilePageContainerComponent } from './public-profile-page-container.component';

const JSON_LD_ID = 'symbiolink-jsonld';
const STATE_SELECTORS: readonly (readonly [ViewState, string])[] = [
  ['LOADING', 'app-skeleton-loader'],
  ['EMPTY', 'app-empty-state-card'],
  ['QUOTA_LOCKED_403', 'app-quota-upgrade-modal'],
  ['ERROR', 'app-problem-details-banner'],
];

async function renderAt(url: string) {
  TestBed.configureTestingModule({
    providers: [provideRouter([{ path: ':username', component: PublicProfilePageContainerComponent }])],
  });
  const harness = await RouterTestingHarness.create();
  const component = await harness.navigateByUrl(url, PublicProfilePageContainerComponent);
  const root = harness.routeNativeElement as HTMLElement;
  const show = (state: ViewState): void => {
    component.state.set(state);
    harness.detectChanges();
  };
  return { harness, component, root, show };
}

function robots(): string | null | undefined {
  return document.querySelector('meta[name="robots"]')?.getAttribute('content');
}

describe('PublicProfilePageContainerComponent (characterization)', () => {
  afterEach(() => document.getElementById(JSON_LD_ID)?.remove());

  it('Given an active profile, When it is visited, Then the title names the profile and robots allows indexing', async () => {
    await renderAt('/valeria.arch');

    expect(TestBed.inject(Title).getTitle()).toBe('Valeria Montes (@valeria.arch) · SymbioLink');
    expect(robots()).toBe('index, follow');
  });

  it('Given an active profile, When it is visited, Then there is a single h1 with the display name', async () => {
    const { root } = await renderAt('/valeria.arch');

    const headings = root.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toContain('Valeria Montes');
  });

  it('Given an active profile, When it is visited, Then Schema.org ProfilePage data is injected', async () => {
    await renderAt('/valeria.arch');

    const script = document.getElementById(JSON_LD_ID);
    expect(script?.getAttribute('type')).toBe('application/ld+json');
    expect(script?.textContent).toContain('ProfilePage');
  });

  it('Given the demo nodes, When rendered, Then every public link, media row and social channel is a real redirect anchor', async () => {
    const { root } = await renderAt('/valeria.arch');
    const model = TestBed.inject(WorkspaceFacadeService).resolvePublicProfileByUsername('valeria.arch');
    const active = model.nodes.filter((node) => node.isActive);
    const links = active.filter((node) => node.kind === 'LINK').length;
    const channels = active.flatMap((node) => (node.kind === 'SOCIAL_GROUP' ? node.channels : [])).length;
    const media = active.filter((node) => node.kind === 'MEDIA_EMBED').length;

    expect(links + channels + media).toBeGreaterThan(0);
    expect(root.querySelectorAll("a[href^='/go/']")).toHaveLength(links + channels + media);
  });

  it('Given a suspended profile, When it is visited, Then the notice replaces the profile and robots blocks indexing', async () => {
    const { root } = await renderAt('/spam-account');

    expect(root.querySelector('app-suspended-profile-notice')).not.toBeNull();
    expect(root.querySelector('app-public-profile-header')).toBeNull();
    expect(robots()).toBe('noindex, nofollow');
  });

  it('Given a profile, When it is visited, Then the page is themed with the profile own template', async () => {
    const { root } = await renderAt('/valeria.arch');
    const profile = TestBed.inject(WorkspaceFacadeService).resolvePublicProfileByUsername('valeria.arch').profile;

    expect(root.querySelector('main')?.getAttribute('data-theme-id')).toBe(profile.activeTemplateId);
  });

  it('Given the public facade, When rendered, Then visitors see no owner controls', async () => {
    const { root } = await renderAt('/valeria.arch');

    expect(root.querySelector('button[aria-pressed]')).toBeNull();
    expect(root.querySelector('a[href="/dashboard"]')).toBeNull();
  });

  it('Given the footer, When rendered, Then it names the profile and invites visitors to claim their own', async () => {
    const { root } = await renderAt('/valeria.arch');

    expect(root.querySelector('footer')?.textContent).toContain('Valeria Montes');
    expect(root.querySelector('footer a[href="/auth"]')?.textContent?.trim()).toBe('Reclamar mi perfil');
  });

  it.each(STATE_SELECTORS)('Given the %s view state, When rendered, Then it shows %s', async (state, selector) => {
    const { show, root } = await renderAt('/valeria.arch');

    show(state);

    expect(root.querySelector(selector)).not.toBeNull();
  });
});
