import { Title } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ViewState } from '../../../../core/models/view-state.model';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { DashboardHomeContainerComponent } from './dashboard-home-container.component';

const STATE_SELECTORS: readonly (readonly [ViewState, string])[] = [
  ['LOADING', 'app-skeleton-loader'],
  ['EMPTY', 'app-empty-state-card'],
  ['QUOTA_LOCKED_403', 'app-quota-upgrade-modal'],
  ['ERROR', 'app-problem-details-banner'],
];

async function render() {
  await TestBed.configureTestingModule({
    imports: [DashboardHomeContainerComponent],
    providers: [provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(DashboardHomeContainerComponent);
  const facade = TestBed.inject(WorkspaceFacadeService);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const show = (state: ViewState): void => {
    facade.viewState.set(state);
    fixture.detectChanges();
  };
  const openTab = (label: string): void => {
    const buttons = Array.from(root.querySelectorAll('nav button'));
    const target = buttons.find((button) => button.textContent?.includes(label));
    target?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
  };
  return { fixture, facade, root, show, openTab };
}

describe('DashboardHomeContainerComponent (characterization)', () => {
  it('Given the dashboard, When it initializes, Then the tab is titled and kept out of indexes', async () => {
    await render();

    expect(TestBed.inject(Title).getTitle()).toBe('SymbioLink Studio · Panel del Creador');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow');
  });

  it.each(STATE_SELECTORS)('Given the %s view state, When rendered, Then it shows %s', async (state, selector) => {
    const { show, root } = await render();

    show(state);

    expect(root.querySelector(selector)).not.toBeNull();
  });

  it('Given the LOADED state, When rendered, Then the studio sections are present', async () => {
    const { root } = await render();

    for (const selector of ['app-dashboard-navbar', 'app-link-create-form', 'app-live-device-preview']) {
      expect(root.querySelector(selector), selector).not.toBeNull();
    }
  });

  it('Given the demo nodes, When rendered, Then there is one link card per node', async () => {
    const { root, facade } = await render();

    expect(root.querySelectorAll('app-link-item-card')).toHaveLength(facade.nodes().length);
  });

  it('Given the dashboard, When rendered, Then it has a single h1 naming the studio', async () => {
    const { root } = await render();

    const headings = root.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toContain('Estudio de presencia digital');
  });

  it('Given the links tab (default), When rendered, Then the theme selector is not shown', async () => {
    const { root } = await render();

    expect(root.querySelector('app-link-create-form')).not.toBeNull();
    expect(root.querySelector('app-template-selector')).toBeNull();
  });

  it('Given the themes tab, When the navigation selects it, Then the selector replaces the links section', async () => {
    const { root, openTab } = await render();

    openTab('Catálogo de temas');

    expect(root.querySelector('app-template-selector')).not.toBeNull();
    expect(root.querySelector('app-link-create-form')).toBeNull();
    expect(root.querySelectorAll('app-link-item-card')).toHaveLength(0);
  });

  it('Given the plan, When rendered, Then a chip shows the plan name and its price', async () => {
    const { root, facade } = await render();

    const chip = root.querySelector('app-page-header app-chip')?.textContent?.trim();
    expect(chip).toBe(`Suscripción: Plan ${facade.quota().planCode} (${facade.quota().monthlyPriceLabel})`);
  });

  it('Given the node list, When rendered, Then its panel counts the nodes in the tree', async () => {
    const { root, facade } = await render();

    const panel = Array.from(root.querySelectorAll('app-panel')).find((candidate) =>
      candidate.textContent?.includes('Nodos ordenados en el perfil activo'),
    );
    expect(panel?.querySelector('app-badge')?.textContent?.trim()).toBe(`${facade.nodes().length} nodos en árbol`);
  });

  it('Given the retired metrics strip, When rendered, Then no analytics tiles are shown', async () => {
    const { root } = await render();

    expect(root.textContent).not.toContain('Visitas acumuladas');
    expect(root.textContent).not.toContain('Clics verificados');
  });

  it('Given the second node, When its "Subir" button is pressed, Then the facade moves it first', async () => {
    const { fixture, root, facade } = await render();
    const second = facade.nodes()[1];

    (root.querySelector(`button[aria-label="Subir posición de ${second.title}"]`) as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(facade.nodes()[0].id).toBe(second.id);
  });

  it('Given a node, When its "Eliminar" button is pressed, Then the facade removes it', async () => {
    const { fixture, root, facade } = await render();
    const before = facade.nodes().length;
    const first = facade.nodes()[0];

    (root.querySelector(`button[aria-label="Eliminar ${first.title}"]`) as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(facade.nodes()).toHaveLength(before - 1);
  });

  it('Given the inspector, When a state chip is pressed, Then the page shows that view state', async () => {
    const { fixture, root } = await render();

    const loading = Array.from(root.querySelectorAll('app-view-state-inspector button.chip__body')).find(
      (chip) => chip.textContent?.trim() === 'LOADING',
    );
    (loading as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(root.querySelector('app-skeleton-loader')).not.toBeNull();
  });
});
