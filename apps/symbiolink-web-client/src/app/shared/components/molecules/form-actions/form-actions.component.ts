import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type FormActionsAlign = 'start' | 'end' | 'between';

/** Fila de acciones de formulario o mensaje: la molécula fija la fila, el organismo decide los botones. */
@Component({
  selector: 'app-form-actions',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-align]': 'align()' },
  templateUrl: './form-actions.component.html',
  styleUrl: './form-actions.component.css',
})
export class FormActionsComponent {
  readonly align = input<FormActionsAlign>('end');
}
