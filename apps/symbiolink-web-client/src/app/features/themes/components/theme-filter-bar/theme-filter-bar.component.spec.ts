import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ThemeFilterBarComponent } from './theme-filter-bar.component';

async function setup(overrides?: {
  activeCategory?: 'ALL' | 'DARK';
  activeTone?: 'ALL' | 'LIGHT' | 'DARK';
  activePlan?: 'ALL' | 'FREE' | 'PRO';
  searchQuery?: string;
}) {
  await TestBed.configureTestingModule({
    imports: [ThemeFilterBarComponent],
  }).compileComponents();

  const fixture = TestBed.createComponent(ThemeFilterBarComponent);
  fixture.componentRef.setInput('activeCategory', overrides?.activeCategory ?? 'ALL');
  fixture.componentRef.setInput('activeTone', overrides?.activeTone ?? 'ALL');
  fixture.componentRef.setInput('activePlan', overrides?.activePlan ?? 'ALL');
  fixture.componentRef.setInput('searchQuery', overrides?.searchQuery ?? '');
  fixture.componentRef.setInput('totalMatches', 8);
  fixture.componentRef.setInput('totalCatalog', 8);
  fixture.detectChanges();
  return fixture;
}

describe('ThemeFilterBarComponent', () => {
  it('Given category, tone and plan controls, When clicked, Then semantic outputs emit', async () => {
    const fixture = await setup();
    const emitted: string[] = [];
    fixture.componentInstance.categorySelected.subscribe((c) => emitted.push(`cat:${c}`));
    fixture.componentInstance.toneSelected.subscribe((t) => emitted.push(`tone:${t}`));
    fixture.componentInstance.planSelected.subscribe((p) => emitted.push(`plan:${p}`));
    fixture.componentInstance.searchChanged.subscribe((q) => emitted.push(`q:${q}`));

    const root = fixture.nativeElement as HTMLElement;
    const findButton = (text: string) =>
      Array.from(root.querySelectorAll('button')).find((b) => b.textContent?.trim() === text);

    findButton('Dark')?.click();
    findButton('Oscuros')?.click();
    findButton('Plan Pro')?.click();
    const input = root.querySelector('#themes-search-input') as HTMLInputElement;
    input.value = 'obsidian';
    input.dispatchEvent(new Event('input'));

    expect(emitted).toEqual(['cat:DARK', 'tone:DARK', 'plan:PRO', 'q:obsidian']);
  });

  it('Given active filters, When Limpiar filtros is clicked, Then filtersReset emits', async () => {
    const fixture = await setup({ activeTone: 'DARK' });
    let resetCalls = 0;
    fixture.componentInstance.filtersReset.subscribe(() => {
      resetCalls += 1;
    });

    const resetBtn = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    ).find((b) => b.textContent?.includes('Limpiar filtros'));
    expect(resetBtn).toBeDefined();
    resetBtn?.click();

    expect(resetCalls).toBe(1);
  });
});
