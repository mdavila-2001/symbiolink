import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {
  TemplateCategoryFilter,
  TemplateId,
  ThemeTemplate,
} from '../../../core/models/theme-template.model';
import { PlanCode } from '../../../core/models/view-state.model';

const CATEGORY_FILTERS: readonly { readonly id: TemplateCategoryFilter; readonly label: string }[] = [
  { id: 'ALL', label: 'Todos los temas' },
  { id: 'MINIMAL', label: 'Minimal' },
  { id: 'DARK', label: 'Dark' },
  { id: 'CREATOR', label: 'Creator' },
  { id: 'PROFESSIONAL', label: 'Professional' },
];

@Component({
  selector: 'app-template-selector',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="sl-panel">
      <div class="sl-panel-header">
        <div>
          <h2 class="sl-panel-title">Catálogo de temas validados por esquema</h2>
          <p class="sl-panel-description">
            Cuatro temas fundacionales con tokens hexadecimales verificados en MongoDB Atlas.
          </p>
        </div>
        <div style="display: flex; flex-wrap: wrap; gap: 6px;" role="tablist" aria-label="Filtrar temas por categoría">
          @for (filter of categories; track filter.id) {
            <button
              type="button"
              role="tab"
              class="sl-btn sl-btn-secondary"
              style="min-height: 32px; padding: 4px 12px;"
              [attr.aria-selected]="activeCategory() === filter.id"
              [style.background-color]="
                activeCategory() === filter.id ? 'var(--sl-color-primary-subtle)' : 'var(--sl-color-surface-muted)'
              "
              [style.color]="
                activeCategory() === filter.id ? 'var(--sl-color-primary)' : 'var(--sl-color-ink-secondary)'
              "
              (click)="selectCategory(filter.id)"
            >
              {{ filter.label }}
            </button>
          }
        </div>
      </div>

      <div style="display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px;">
        @for (theme of templates(); track theme.id) {
          <article
            style="
              border-radius: var(--sl-radius-md);
              padding: 16px;
              display: flex;
              flex-direction: column;
              justify-content: space-between;
              gap: 12px;
            "
            [style.background-color]="
              activeTemplateId() === theme.id
                ? 'var(--sl-color-primary-subtle)'
                : 'var(--sl-color-surface-subtle)'
            "
          >
            <div>
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
                <h3 style="font-size: 0.9375rem; font-weight: 600; color: var(--sl-color-ink);">
                  {{ theme.name }}
                </h3>
                @if (theme.isPremium) {
                  <span class="sl-chip sl-chip-warning">Plan Pro</span>
                } @else {
                  <span class="sl-chip sl-chip-success">Incluido en Básico</span>
                }
              </div>
              <p style="font-size: 0.8125rem; color: var(--sl-color-ink-secondary); margin-top: 4px;">
                {{ theme.studioAlias }} · {{ theme.description }}
              </p>
            </div>

            <div
              style="
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 10px 12px;
                border-radius: var(--sl-radius-sm);
              "
              [style.background-color]="theme.tokens.global.backgroundColor"
              [style.color]="theme.tokens.global.textColor"
            >
              <span style="font-size: 0.8125rem; font-weight: 600;">Vista de contraste</span>
              <span
                style="
                  display: inline-block;
                  padding: 3px 10px;
                  border-radius: 6px;
                  font-size: 0.75rem;
                  font-weight: 600;
                "
                [style.background-color]="theme.tokens.button.backgroundColor"
                [style.color]="theme.tokens.button.textColor"
              >
                Acción
              </span>
            </div>

            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px;">
              <span style="font-size: 0.8125rem; color: var(--sl-color-ink-secondary);">
                Botón {{ theme.tokens.button.variant }}
              </span>
              <button
                type="button"
                class="sl-btn"
                [class.sl-btn-primary]="activeTemplateId() !== theme.id"
                [class.sl-btn-secondary]="activeTemplateId() === theme.id"
                style="min-height: 32px; padding: 4px 12px;"
                (click)="chooseTemplate(theme)"
              >
                @if (activeTemplateId() === theme.id) {
                  Tema activo
                } @else if (theme.isPremium && currentPlan() === 'BASICO') {
                  Activar con Pro
                } @else {
                  Aplicar tema
                }
              </button>
            </div>
          </article>
        }
      </div>
    </section>
  `,
})
export class TemplateSelectorComponent {
  readonly templates = input.required<readonly ThemeTemplate[]>();
  readonly activeTemplateId = input.required<TemplateId>();
  readonly activeCategory = input.required<TemplateCategoryFilter>();
  readonly currentPlan = input.required<PlanCode>();

  readonly categorySelected = output<TemplateCategoryFilter>();
  readonly templateSelected = output<ThemeTemplate>();

  readonly categories = CATEGORY_FILTERS;

  selectCategory(category: TemplateCategoryFilter): void {
    this.categorySelected.emit(category);
  }

  chooseTemplate(template: ThemeTemplate): void {
    this.templateSelected.emit(template);
  }
}
