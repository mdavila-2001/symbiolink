import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { StageActionCategory } from '../live-device-preview/preview-rows.model';

/** Barra contextual de acciones rápidas para un elemento seleccionado en el lienzo interactivo. */
@Component({
  selector: 'app-stage-quick-bar',
  standalone: true,
  imports: [],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './stage-quick-bar.component.html',
  styleUrl: './stage-quick-bar.component.css',
})
export class StageQuickBarComponent {
  readonly category = input.required<StageActionCategory>();
  readonly disabled = input<boolean>(false);

  readonly moveUp = output<void>();
  readonly moveDown = output<void>();
  readonly duplicate = output<void>();
  readonly toggleHide = output<void>();
  readonly remove = output<void>();
}
