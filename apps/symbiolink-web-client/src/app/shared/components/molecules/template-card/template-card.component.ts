import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  formatThemeFontLabel,
  resolveThemeTone,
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

const TONE_LABELS: Readonly<Record<'LIGHT' | 'DARK', string>> = {
  LIGHT: 'Claro',
  DARK: 'Oscuro',
};

/** Tarjeta compacta del catálogo de temas: muestra cromática/tipográfica, acceso por plan y acciones Probar/Aplicar. */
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
  readonly isPreviewing = input<boolean>(false);

  readonly templateSelected = output<ThemeTemplate>();
  readonly previewRequested = output<ThemeTemplate>();
  readonly restoreRequested = output<void>();

  protected readonly isActive = computed(() => this.availability() === 'active');
  protected readonly actionLabel = computed(() => ACTION_LABELS[this.availability()]);
  protected readonly previewVariables = computed(() => toThemeCssVariables(this.template().tokens));
  protected readonly fontLabel = computed(() =>
    formatThemeFontLabel(this.template().tokens.global.fontFamily),
  );
  protected readonly toneLabel = computed(() => TONE_LABELS[resolveThemeTone(this.template())]);

  protected handleApply(): void {
    if (!this.isActive()) {
      this.templateSelected.emit(this.template());
    }
  }

  protected handlePreviewToggle(): void {
    if (this.isPreviewing()) {
      this.restoreRequested.emit();
      return;
    }
    this.previewRequested.emit(this.template());
  }
}
