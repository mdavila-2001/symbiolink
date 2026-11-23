import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LinkButtonComponent } from '../../../../shared/components/atoms/link-button/link-button.component';
import type { StageViewportMode } from '../live-device-preview/preview-rows.model';

/** Cabecera del escenario de previsualización con selector Móvil/Desktop y acceso al perfil SSR. */
@Component({
  selector: 'app-preview-stage-bar',
  standalone: true,
  imports: [LinkButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './preview-stage-bar.component.html',
  styleUrl: './preview-stage-bar.component.css',
})
export class PreviewStageBarComponent {
  readonly panelTitle = input.required<string>();
  readonly viewport = input.required<StageViewportMode>();
  readonly username = input.required<string>();

  readonly viewportChanged = output<StageViewportMode>();

  protected selectViewport(mode: StageViewportMode): void {
    this.viewportChanged.emit(mode);
  }
}
