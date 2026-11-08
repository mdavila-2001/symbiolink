import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  TemplateAvailability,
  ThemeTemplate,
  toThemeCssVariables,
} from '../../../../core/models/theme-template.model';
import { BadgeComponent } from '../../atoms/badge/badge.component';
import { ButtonComponent } from '../../atoms/button/button.component';

const ACTION_LABELS: Readonly<Record<TemplateAvailability, string>> = {
  active: 'Tema activo',
  available: 'Aplicar tema',
  locked: 'Activar con Pro',
};

/** Tarjeta del catálogo de temas: plan requerido, vista de contraste con los tokens del tema y acción. */
@Component({
  selector: 'app-template-card',
  standalone: true,
  imports: [BadgeComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './template-card.component.html',
  styleUrl: './template-card.component.css',
})
export class TemplateCardComponent {
  readonly template = input.required<ThemeTemplate>();
  readonly availability = input.required<TemplateAvailability>();

  readonly templateSelected = output<ThemeTemplate>();

  protected readonly isActive = computed(() => this.availability() === 'active');
  protected readonly actionLabel = computed(() => ACTION_LABELS[this.availability()]);
  protected readonly previewVariables = computed(() => toThemeCssVariables(this.template().tokens));
}
