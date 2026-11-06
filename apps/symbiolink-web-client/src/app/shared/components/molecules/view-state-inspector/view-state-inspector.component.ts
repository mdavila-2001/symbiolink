import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ViewState } from '../../../../core/models/view-state.model';
import { ChipComponent } from '../../atoms/chip/chip.component';

const VIEW_STATES: readonly ViewState[] = ['LOADED', 'LOADING', 'EMPTY', 'QUOTA_LOCKED_403', 'ERROR'];

/** Herramienta de demostración: fuerza uno de los 5 estados de vista hasta que haya HTTP real. */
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
  readonly stateSelected = output<ViewState>();

  protected readonly states = VIEW_STATES;
}
