import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  matchesThemeFilters,
  TemplateAvailability,
  TemplateCategoryFilter,
  templateAvailabilityFor,
  TemplateId,
  ThemePlanFilter,
  ThemeTemplate,
  ThemeToneFilter,
} from '../../../../core/models/theme-template.model';
import { PlanCode } from '../../../../core/models/view-state.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { TemplateCardComponent } from '../../../../shared/components/molecules/template-card/template-card.component';
import { EmptyStateCardComponent } from '../../../../shared/components/view-states/empty-state-card/empty-state-card.component';
import { ThemeFilterBarComponent } from '../theme-filter-bar/theme-filter-bar.component';

const INITIAL_VISIBLE_TEMPLATES = 8;
const PAGE_INCREMENT_TEMPLATES = 8;
const FILTER_ALL = 'ALL' as const;

interface TemplateEntry {
  readonly template: ThemeTemplate;
  readonly availability: TemplateAvailability;
  readonly isPreviewing: boolean;
}

/** Catálogo de temas v4.2: filtros combinados, galería 2 columnas, previsualización efímera y carga progresiva. */
@Component({
  selector: 'app-template-selector',
  standalone: true,
  imports: [
    PanelComponent,
    BadgeComponent,
    ButtonComponent,
    ThemeFilterBarComponent,
    TemplateCardComponent,
    EmptyStateCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './template-selector.component.html',
  styleUrl: './template-selector.component.css',
})
export class TemplateSelectorComponent {
  readonly templates = input.required<readonly ThemeTemplate[]>();
  readonly activeTemplateId = input.required<TemplateId>();
  readonly activeCategory = input.required<TemplateCategoryFilter>();
  readonly currentPlan = input.required<PlanCode>();
  readonly previewingTemplateId = input<TemplateId | null>(null);

  readonly categorySelected = output<TemplateCategoryFilter>();
  readonly templateSelected = output<ThemeTemplate>();
  readonly templatePreviewed = output<ThemeTemplate>();
  readonly previewCleared = output<void>();

  protected readonly toneFilter = signal<ThemeToneFilter>(FILTER_ALL);
  protected readonly planFilter = signal<ThemePlanFilter>(FILTER_ALL);
  protected readonly searchQuery = signal<string>('');
  protected readonly visibleLimit = signal<number>(INITIAL_VISIBLE_TEMPLATES);

  protected readonly activeTemplateLabel = computed<string>(() => {
    const active = this.templates().find((item) => item.id === this.activeTemplateId());
    return active ? active.name : this.activeTemplateId();
  });

  protected readonly previewingTemplate = computed<ThemeTemplate | undefined>(() => {
    const previewId = this.previewingTemplateId();
    return previewId ? this.templates().find((item) => item.id === previewId) : undefined;
  });

  protected readonly filteredEntries = computed<readonly TemplateEntry[]>(() => {
    const criteria = {
      category: this.activeCategory(),
      tone: this.toneFilter(),
      plan: this.planFilter(),
      query: this.searchQuery(),
    };
    const previewId = this.previewingTemplateId();
    return this.templates()
      .filter((template) => matchesThemeFilters(template, criteria))
      .map((template) => ({
        template,
        availability: templateAvailabilityFor(template, this.activeTemplateId(), this.currentPlan()),
        isPreviewing: previewId === template.id && this.activeTemplateId() !== template.id,
      }));
  });

  protected readonly visibleEntries = computed<readonly TemplateEntry[]>(() =>
    this.filteredEntries().slice(0, this.visibleLimit()),
  );

  protected readonly hasMore = computed<boolean>(
    () => this.filteredEntries().length > this.visibleEntries().length,
  );

  protected selectCategory(category: TemplateCategoryFilter): void {
    this.visibleLimit.set(INITIAL_VISIBLE_TEMPLATES);
    this.categorySelected.emit(category);
  }

  protected selectTone(tone: ThemeToneFilter): void {
    this.toneFilter.set(tone);
    this.visibleLimit.set(INITIAL_VISIBLE_TEMPLATES);
  }

  protected selectPlan(plan: ThemePlanFilter): void {
    this.planFilter.set(plan);
    this.visibleLimit.set(INITIAL_VISIBLE_TEMPLATES);
  }

  protected updateSearch(query: string): void {
    this.searchQuery.set(query);
    this.visibleLimit.set(INITIAL_VISIBLE_TEMPLATES);
  }

  protected resetFilters(): void {
    this.toneFilter.set(FILTER_ALL);
    this.planFilter.set(FILTER_ALL);
    this.searchQuery.set('');
    this.visibleLimit.set(INITIAL_VISIBLE_TEMPLATES);
    if (this.activeCategory() !== FILTER_ALL) {
      this.categorySelected.emit(FILTER_ALL);
    }
  }

  protected showMore(): void {
    this.visibleLimit.update((current) => current + PAGE_INCREMENT_TEMPLATES);
  }
}
