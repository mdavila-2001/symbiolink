import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TemplateAvailability, ThemeTemplate } from '../../../../core/models/theme-template.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';

const ACTION_LABELS: Readonly<Record<TemplateAvailability, string>> = {
  active: 'Tema activo',
  locked: 'Activar con Pro',
  available: 'Aplicar tema',
};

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
}
