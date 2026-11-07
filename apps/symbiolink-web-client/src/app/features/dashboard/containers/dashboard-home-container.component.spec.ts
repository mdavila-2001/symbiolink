import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { routes } from '../../../app.routes';
import { WorkspaceFacadeService } from '../../../core/services/workspace-facade.service';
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
});
