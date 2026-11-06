import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  TemplateAvailability,
  TemplateCategoryFilter,
  TemplateId,
  ThemeTemplate,
} from '../../../../core/models/theme-template.model';
import { PlanCode } from '../../../../core/models/view-state.model';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { availabilityFor, TemplateSelectorComponent } from './template-selector.component';

async function render(inputs: { activeTemplateId?: TemplateId; activeCategory?: TemplateCategoryFilter; currentPlan?: PlanCode } = {}) {
  await TestBed.configureTestingModule({ imports: [TemplateSelectorComponent] }).compileComponents();
  const catalog = TestBed.inject(ThemeEngineService).catalog();
  const fixture = TestBed.createComponent(TemplateSelectorComponent);
  fixture.componentRef.setInput('templates', catalog);
  fixture.componentRef.setInput('activeTemplateId', inputs.activeTemplateId ?? 'minimal');
  fixture.componentRef.setInput('activeCategory', inputs.activeCategory ?? 'ALL');
  fixture.componentRef.setInput('currentPlan', inputs.currentPlan ?? 'BASICO');
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  return { fixture, root, catalog };
}

describe('availabilityFor', () => {
  const free = { id: 'dark', isPremium: false } as ThemeTemplate;
  const premium = { id: 'creator', isPremium: true } as ThemeTemplate;

  it.each([
    [free, 'dark', 'BASICO', 'active'],
    [free, 'minimal', 'BASICO', 'available'],
    [premium, 'minimal', 'BASICO', 'locked'],
    [premium, 'minimal', 'PRO', 'available'],
    [premium, 'creator', 'PRO', 'active'],
  ] as const)(
    'Given theme %o, active %s and plan %s, When evaluated, Then it is %s',
    (theme, activeId, plan, expected: TemplateAvailability) => {
      expect(availabilityFor(theme, activeId, plan)).toBe(expected);
    },
  );
});

describe('TemplateSelectorComponent', () => {
  it('Given the catalog, When rendered, Then one card per template is shown', async () => {
    const { root, catalog } = await render();

    expect(root.querySelectorAll('app-template-card')).toHaveLength(catalog.length);
  });

  it('Given the basic plan, When rendered, Then premium cards are locked and the active one is marked', async () => {
    const { root } = await render();

    const labels = Array.from(root.querySelectorAll('app-template-card button')).map((button) => button.textContent?.trim());
    expect(labels).toEqual(['Tema activo', 'Aplicar tema', 'Activar con Pro', 'Activar con Pro']);
  });

  it('Given the pro plan, When rendered, Then no card is locked', async () => {
    const { root } = await render({ currentPlan: 'PRO' });

    const labels = Array.from(root.querySelectorAll('app-template-card button')).map((button) => button.textContent?.trim());
    expect(labels).not.toContain('Activar con Pro');
  });

  it('Given the active category, When rendered, Then its tab is selected inside a named tablist', async () => {
    const { root } = await render({ activeCategory: 'DARK' });

    expect(root.querySelector('[role="tablist"]')?.getAttribute('aria-label')).toBe('Filtrar temas por categoría');
    expect(root.querySelector('[data-tab-id="DARK"]')?.getAttribute('aria-selected')).toBe('true');
  });

  it('Given a category tab, When it is clicked, Then categorySelected emits the category', async () => {
    const { fixture, root } = await render();
    const emitted: TemplateCategoryFilter[] = [];
    fixture.componentInstance.categorySelected.subscribe((category) => emitted.push(category));

    (root.querySelector('[data-tab-id="MINIMAL"]') as HTMLButtonElement).click();

    expect(emitted).toEqual(['MINIMAL']);
  });

  it('Given a card action, When pressed, Then templateSelected emits that template', async () => {
    const { fixture, root, catalog } = await render();
    const emitted: ThemeTemplate[] = [];
    fixture.componentInstance.templateSelected.subscribe((template) => emitted.push(template));

    (root.querySelectorAll('app-template-card button')[1] as HTMLButtonElement).click();

    expect(emitted).toEqual([catalog[1]]);
  });
});
