import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  isTemplateCategoryFilter,
  TEMPLATE_CATEGORY_TABS,
  TemplateAvailability,
  TemplateCategoryFilter,
  TemplateId,
  ThemeTemplate,
} from '../../../../core/models/theme-template.model';
import { PlanCode } from '../../../../core/models/view-state.model';
import { TabListComponent } from '../../../../shared/components/atoms/tab-list/tab-list.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { TemplateCardComponent } from '../../../../shared/components/molecules/template-card/template-card.component';

/** Un tema es aplicable salvo que ya esté activo o que el plan actual no incluya los temas premium. */
export function availabilityFor(theme: ThemeTemplate, activeId: TemplateId, plan: PlanCode): TemplateAvailability {
  if (theme.id === activeId) {
    return 'active';
  }
  return theme.isPremium && plan === 'BASICO' ? 'locked' : 'available';
}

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

  protected readonly cards = computed(() =>
    this.templates().map((theme) => ({
      theme,
      availability: availabilityFor(theme, this.activeTemplateId(), this.currentPlan()),
    })),
  );

  protected selectCategory(id: string): void {
    if (isTemplateCategoryFilter(id)) {
      this.categorySelected.emit(id);
    }
  }
}
