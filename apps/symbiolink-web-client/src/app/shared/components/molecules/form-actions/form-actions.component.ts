import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { InteractiveState } from '../../atoms/atoms.model';
import { ButtonComponent } from '../../atoms/button/button.component';

/**
 * Barra de acciones de un formulario. El botón primario es `type="submit"`: envía el
 * `<form>` que lo contiene, así que no emite evento propio.
 */
@Component({
  selector: 'app-form-actions',
  standalone: true,
  imports: [ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './form-actions.component.html',
  styleUrl: './form-actions.component.css',
})
export class FormActionsComponent {
  readonly primaryLabel = input.required<string>();
  readonly secondaryLabel = input<string>('');
  readonly primaryState = input<InteractiveState>('idle');

  readonly secondaryPressed = output<void>();
}

