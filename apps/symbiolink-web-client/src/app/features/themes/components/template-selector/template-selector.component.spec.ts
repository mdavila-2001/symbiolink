import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PlanCode } from '../../../../core/models/view-state.model';
import {
  TemplateCategoryFilter,
  TemplateId,
  ThemeTemplate,
} from '../../../../core/models/theme-template.model';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { TemplateSelectorComponent } from './template-selector.component';

async function render(plan: PlanCode = 'BASICO', activeId: TemplateId = 'minimal') {
  await TestBed.configureTestingModule({
    imports: [TemplateSelectorComponent],
  }).compileComponents();
  const catalog = TestBed.inject(ThemeEngineService).catalog();
  const fixture = TestBed.createComponent(TemplateSelectorComponent);
  fixture.componentRef.setInput('templates', catalog);
  fixture.componentRef.setInput('activeTemplateId', activeId);
  fixture.componentRef.setInput('activeCategory', 'ALL');
  fixture.componentRef.setInput('currentPlan', plan);
  const categories: TemplateCategoryFilter[] = [];
  const chosen: ThemeTemplate[] = [];
  fixture.componentInstance.categorySelected.subscribe((category) => categories.push(category));
  fixture.componentInstance.templateSelected.subscribe((template) => chosen.push(template));
  fixture.detectChanges();
  return { root: fixture.nativeElement as HTMLElement, catalog, categories, chosen };
}

function buttonLabels(root: HTMLElement): string[] {
  return Array.from(root.querySelectorAll('app-template-card button')).map(
    (button) => button.textContent?.trim() ?? '',
  );
}

describe('TemplateSelectorComponent', () => {
  it('Given the eight catalog templates, When rendered, Then eight template cards exist', async () => {
    const { root } = await render();

    expect(root.querySelectorAll('app-template-card')).toHaveLength(8);
  });

  it('Given the Dark tab, When selected, Then categorySelected emits DARK', async () => {
    const { root, categories } = await render();
    const darkTab = Array.from(root.querySelectorAll('[role="tab"]')).find(
      (tab) => tab.textContent?.trim() === 'Dark',
    );
    (darkTab as HTMLButtonElement | undefined)?.click();

    expect(categories).toEqual(['DARK']);
  });

  it('Given plan BASICO, When rendered, Then premium cards are locked and the active one is marked', async () => {
    const { root, catalog } = await render('BASICO', 'minimal');
    const premiumCount = catalog.filter((theme) => theme.isPremium).length;
    const labels = buttonLabels(root);

    expect(labels.filter((label) => label === 'Activar con Pro')).toHaveLength(premiumCount);
    expect(labels.filter((label) => label === 'Tema activo')).toHaveLength(1);
  });

  it('Given plan PRO, When rendered, Then no card is locked', async () => {
    const { root } = await render('PRO', 'minimal');

    expect(buttonLabels(root)).not.toContain('Activar con Pro');
  });

  it('Given a card button, When pressed, Then templateSelected emits that template', async () => {
    const { root, catalog, chosen } = await render('PRO', 'minimal');
    const darkIndex = catalog.findIndex((theme) => theme.id === 'dark');
    root.querySelectorAll<HTMLButtonElement>('app-template-card button')[darkIndex].click();

    expect(chosen.map((theme) => theme.id)).toEqual(['dark']);
  });

  it('Given the selector, When rendered, Then it exposes an accessible tablist for categories', async () => {
    const { root } = await render();

    expect(root.querySelector('[role="tablist"]')?.getAttribute('aria-label')).toBe(
      'Filtrar temas por categoría',
    );
  });
});
