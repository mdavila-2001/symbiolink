import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ViewState } from '../../../../core/models/view-state.model';
import { ChipComponent } from '../../atoms/chip/chip.component';

const VIEW_STATES: readonly ViewState[] = [
  'LOADING',
  'LOADED',
  'EMPTY',
  'QUOTA_LOCKED_403',
  'ERROR',
];

/**
 * Herramienta temporal para forzar el estado de la vista mientras no hay API real.
 * Se borra entera (carpeta y consumidor) cuando ms-identity y ms-profile estén conectados.
 */
@Component({
  selector: 'app-view-state-inspector',
  standalone: true,
  imports: [ChipComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './view-state-inspector.component.html',
  styleUrl: './view-state-inspector.component.css',
})
export class ViewStateInspectorComponent {
  readonly current = input.required<ViewState>();
  readonly viewStateSelected = output<ViewState>();

  protected readonly viewStates = VIEW_STATES;
}
