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

async function render(
  plan: PlanCode = 'BASICO',
  activeId: TemplateId = 'minimal',
  extraTemplates: readonly ThemeTemplate[] = [],
  previewingId: TemplateId | null = null,
) {
  await TestBed.configureTestingModule({
    imports: [TemplateSelectorComponent],
  }).compileComponents();
  const baseCatalog = TestBed.inject(ThemeEngineService).catalog();
  const catalog = [...baseCatalog, ...extraTemplates];
  const fixture = TestBed.createComponent(TemplateSelectorComponent);
  fixture.componentRef.setInput('templates', catalog);
  fixture.componentRef.setInput('activeTemplateId', activeId);
  fixture.componentRef.setInput('activeCategory', 'ALL');
  fixture.componentRef.setInput('currentPlan', plan);
  fixture.componentRef.setInput('previewingTemplateId', previewingId);
  const categories: TemplateCategoryFilter[] = [];
  const chosen: ThemeTemplate[] = [];
  const previewed: ThemeTemplate[] = [];
  let cleared = 0;
  fixture.componentInstance.categorySelected.subscribe((category) => categories.push(category));
  fixture.componentInstance.templateSelected.subscribe((template) => chosen.push(template));
  fixture.componentInstance.templatePreviewed.subscribe((template) => previewed.push(template));
  fixture.componentInstance.previewCleared.subscribe(() => {
    cleared += 1;
  });
  fixture.detectChanges();
  return {
    fixture,
    root: fixture.nativeElement as HTMLElement,
    catalog,
    categories,
    chosen,
    previewed,
    getCleared: () => cleared,
  };
}

function applyButtonLabels(root: HTMLElement): string[] {
  return Array.from(root.querySelectorAll('app-template-card app-button[data-action="apply"] button')).map(
    (button) => button.textContent?.trim() ?? '',
  );
}

describe('TemplateSelectorComponent', () => {
  it('Given the eight catalog templates, When rendered, Then eight template cards exist in the initial batch', async () => {
    const { root } = await render();

    expect(root.querySelectorAll('app-template-card')).toHaveLength(8);
    expect(root.textContent).toContain('Activo: Minimalist Clean');
  });

  it('Given more than 8 templates, When Mostrar más is clicked, Then remaining templates appear', async () => {
    await TestBed.configureTestingModule({ imports: [TemplateSelectorComponent] }).compileComponents();
    const base = TestBed.inject(ThemeEngineService).findById('minimal');
    TestBed.resetTestingModule();
    const extras: ThemeTemplate[] = [1, 2, 3].map((n) => ({
      ...base,
      id: `extra-${n}`,
      name: `Extra Theme ${n}`,
    }));
    const { fixture, root } = await render('PRO', 'minimal', extras);

    expect(root.querySelectorAll('app-template-card')).toHaveLength(8);
    const moreBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Mostrar más (8 de 11)'),
    );
    expect(moreBtn).toBeDefined();
    moreBtn?.click();
    fixture.detectChanges();

    expect(root.querySelectorAll('app-template-card')).toHaveLength(11);
  });

  it('Given combined tone and plan filters and search, When used and reset, Then filtered results and empty state behave cleanly', async () => {
    const { fixture, root } = await render();
    const clickButton = (text: string) => {
      const btn = Array.from(root.querySelectorAll('button')).find(
        (b) => b.textContent?.trim() === text,
      );
      (btn as HTMLButtonElement | undefined)?.click();
      fixture.detectChanges();
    };

    clickButton('Oscuros');
    clickButton('Incluido en Básico');
    expect(root.querySelectorAll('app-template-card')).toHaveLength(1);
    expect(root.textContent).toContain('Dark Mode');

    const searchInput = root.querySelector('#themes-search-input') as HTMLInputElement;
    searchInput.value = 'tema-inexistente';
    searchInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(root.querySelector('app-empty-state-card')).not.toBeNull();
    clickButton('Limpiar filtros');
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
    const labels = applyButtonLabels(root);

    expect(labels.filter((label) => label === 'Activar con Pro')).toHaveLength(premiumCount);
    expect(labels.filter((label) => label === 'Tema activo')).toHaveLength(1);
  });

  it('Given plan PRO, When rendered, Then no card is locked', async () => {
    const { root } = await render('PRO', 'minimal');

    expect(applyButtonLabels(root)).not.toContain('Activar con Pro');
  });

  it('Given Probar and Aplicar buttons, When pressed, Then templatePreviewed and templateSelected emit cleanly', async () => {
    const { root, catalog, chosen, previewed } = await render('BASICO', 'minimal');
    const creatorIndex = catalog.findIndex((theme) => theme.id === 'creator');
    const card = root.querySelectorAll('app-template-card')[creatorIndex];
    card.querySelector<HTMLButtonElement>('app-button[data-action="preview"] button')?.click();
    card.querySelector<HTMLButtonElement>('app-button[data-action="apply"] button')?.click();

    expect(previewed.map((t) => t.id)).toEqual(['creator']);
    expect(chosen.map((t) => t.id)).toEqual(['creator']);
  });

  it('Given an active previewingTemplateId, When Restaurar is pressed in preview strip, Then previewCleared emits', async () => {
    const { root, getCleared } = await render('BASICO', 'minimal', [], 'creator');
    expect(root.querySelector('.preview-strip')?.textContent).toContain('Creator Vibrant');

    const restoreBtn = Array.from(root.querySelectorAll('.preview-strip button')).find((b) =>
      b.textContent?.includes('Restaurar'),
    ) as HTMLButtonElement | undefined;
    restoreBtn?.click();

    expect(getCleared()).toBe(1);
  });
});
