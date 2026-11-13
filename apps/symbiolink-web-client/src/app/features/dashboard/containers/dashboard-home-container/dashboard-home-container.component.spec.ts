import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { routes } from '../../../../app.routes';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { DashboardHomeContainerComponent } from './dashboard-home-container.component';

async function render() {
  await TestBed.configureTestingModule({
    imports: [DashboardHomeContainerComponent],
    providers: [provideRouter(routes)],
  }).compileComponents();
  const fixture = TestBed.createComponent(DashboardHomeContainerComponent);
  fixture.detectChanges();
  return { fixture, facade: TestBed.inject(WorkspaceFacadeService) };
}

describe('DashboardHomeContainerComponent', () => {
  it.each([
    ['LOADING', 'app-skeleton-loader'],
    ['EMPTY', 'app-empty-state-card'],
    ['QUOTA_LOCKED_403', 'app-quota-upgrade-modal'],
    ['ERROR', 'app-problem-details-banner'],
    ['LOADED', 'app-live-device-preview'],
  ] as const)('Given state %s, When rendered, Then %s shows', async (state, selector) => {
    const { fixture, facade } = await render();
    facade.viewState.set(state);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector(selector)).toBeTruthy();
  });

  it('Given the loaded dashboard, When rendered, Then it has one h1 naming the profile', async () => {
    const { fixture } = await render();
    const headings = (fixture.nativeElement as HTMLElement).querySelectorAll('h1');

    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toContain('Valeria Montes');
  });

  it('Given the seeded nodes, When rendered, Then one item card exists per node', async () => {
    const { fixture, facade } = await render();
    const cards = (fixture.nativeElement as HTMLElement).querySelectorAll('app-link-item-card');

    expect(cards).toHaveLength(facade.nodes().length);
  });

  it('Given the dashboard, When initialised, Then robots is noindex', async () => {
    await render();

    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex, nofollow');
  });

  it('Given the loaded dashboard, When rendered, Then there is no KPI strip and the plan badge shows in the header', async () => {
    const { fixture } = await render();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.textContent).not.toContain('Visitas acumuladas');
    expect(root.querySelector('app-page-header app-badge')?.textContent?.trim()).toBe(
      'Plan BASICO · $0.00 / mes',
    );
  });

  it('Given the default LINKS tab, When rendered, Then the editor shows and the theme selector does not', async () => {
    const { fixture } = await render();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('app-link-create-form')).not.toBeNull();
    expect(root.querySelector('app-template-selector')).toBeNull();
  });

  it('Given the Themes nav button, When clicked, Then the theme selector replaces the editor', async () => {
    const { fixture } = await render();
    const root = fixture.nativeElement as HTMLElement;
    const themesButton = Array.from(root.querySelectorAll('button.nav__item')).find((button) =>
      button.textContent?.includes('Catálogo de temas'),
    );
    (themesButton as HTMLButtonElement | undefined)?.click();
    fixture.detectChanges();

    expect(root.querySelector('app-template-selector')).not.toBeNull();
    expect(root.querySelector('app-link-create-form')).toBeNull();
    expect(root.querySelector('app-live-device-preview')).not.toBeNull();
  });

  it('Given the dashboard, When rendered, Then no inline styles remain in the markup', async () => {
    const { fixture } = await render();

    expect(
      (fixture.nativeElement as HTMLElement).querySelectorAll('[style*="margin"]'),
    ).toHaveLength(0);
  });

  it('Given two link item cards, When the first is dragged and dropped onto the third, Then the facade reorders the nodes', async () => {
    const { fixture, facade } = await render();
    const initialIds = facade.nodes().map((n) => n.id);
    const articles = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'app-link-item-card article.card',
    );

    articles[0].dispatchEvent(new Event('dragstart'));
    fixture.detectChanges();
    articles[2].dispatchEvent(new Event('drop', { cancelable: true }));
    fixture.detectChanges();

    const updatedIds = facade.nodes().map((n) => n.id);
    expect(updatedIds[2]).toBe(initialIds[0]);
  });
});
