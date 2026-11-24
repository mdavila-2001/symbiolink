import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  isTemplateCategoryFilter,
  TEMPLATE_CATEGORY_TABS,
  THEME_PLAN_FILTER_OPTIONS,
  THEME_TONE_FILTER_OPTIONS,
  type TemplateCategoryFilter,
  type ThemePlanFilter,
  type ThemeToneFilter,
} from '../../../../core/models/theme-template.model';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { ChipComponent } from '../../../../shared/components/atoms/chip/chip.component';
import { TabListComponent } from '../../../../shared/components/atoms/tab-list/tab-list.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';

const FILTER_ALL = 'ALL' as const;

/** Barra modular de búsqueda y filtros combinados (categoría, tono claro/oscuro y plan) para el catálogo de temas. */
@Component({
  selector: 'app-theme-filter-bar',
  standalone: true,
  imports: [TabListComponent, TextInputComponent, ChipComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './theme-filter-bar.component.html',
  styleUrl: './theme-filter-bar.component.css',
})
export class ThemeFilterBarComponent {
  readonly activeCategory = input.required<TemplateCategoryFilter>();
  readonly activeTone = input.required<ThemeToneFilter>();
  readonly activePlan = input.required<ThemePlanFilter>();
  readonly searchQuery = input.required<string>();
  readonly totalMatches = input.required<number>();
  readonly totalCatalog = input.required<number>();

  readonly categorySelected = output<TemplateCategoryFilter>();
  readonly toneSelected = output<ThemeToneFilter>();
  readonly planSelected = output<ThemePlanFilter>();
  readonly searchChanged = output<string>();
  readonly filtersReset = output<void>();

  protected readonly categoryTabs = TEMPLATE_CATEGORY_TABS;
  protected readonly toneOptions = THEME_TONE_FILTER_OPTIONS;
  protected readonly planOptions = THEME_PLAN_FILTER_OPTIONS;

  protected readonly hasActiveFilters = computed<boolean>(
    () =>
      this.activeCategory() !== FILTER_ALL ||
      this.activeTone() !== FILTER_ALL ||
      this.activePlan() !== FILTER_ALL ||
      this.searchQuery().trim().length > 0,
  );

  protected selectCategory(tabId: string): void {
    if (isTemplateCategoryFilter(tabId)) {
      this.categorySelected.emit(tabId);
    }
  }
}
