import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  isTemplateCategoryFilter,
  TEMPLATE_CATEGORY_TABS,
  TemplateAvailability,
  TemplateCategoryFilter,
  templateAvailabilityFor,
  TemplateId,
  ThemeTemplate,
} from '../../../../core/models/theme-template.model';
import { PlanCode } from '../../../../core/models/view-state.model';
import { TabListComponent } from '../../../../shared/components/atoms/tab-list/tab-list.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { TemplateCardComponent } from '../../../../shared/components/molecules/template-card/template-card.component';

interface TemplateEntry {
  readonly template: ThemeTemplate;
  readonly availability: TemplateAvailability;
}

/** Catálogo de temas: filtro por categoría (tablist accesible) y una tarjeta por tema según el plan. */
@Component({
  selector: 'app-template-selector',
  standalone: true,
  imports: [PanelComponent, TabListComponent, TemplateCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './template-selector.component.html',
  styleUrl: './template-selector.component.css',
})
export class TemplateSelectorComponent {
  readonly templates = input.required<readonly ThemeTemplate[]>();
  readonly activeTemplateId = input.required<TemplateId>();
  readonly activeCategory = input.required<TemplateCategoryFilter>();
  readonly currentPlan = input.required<PlanCode>();

  readonly categorySelected = output<TemplateCategoryFilter>();
  readonly templateSelected = output<ThemeTemplate>();

  protected readonly categoryTabs = TEMPLATE_CATEGORY_TABS;

  protected readonly entries = computed<readonly TemplateEntry[]>(() =>
    this.templates().map((template) => ({
      template,
      availability: templateAvailabilityFor(template, this.activeTemplateId(), this.currentPlan()),
    })),
  );

  protected selectCategory(tabId: string): void {
    if (isTemplateCategoryFilter(tabId)) {
      this.categorySelected.emit(tabId);
    }
  }
}
