import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { ButtonComponent } from '../../atoms/button/button.component';
import { TextInputComponent } from '../../atoms/text-input/text-input.component';

const LABEL_SHOW = 'Mostrar contraseña';
const LABEL_HIDE = 'Ocultar contraseña';

/** Campo de contraseña con botón mostrar/ocultar en la ranura final del `app-text-input`. */
@Component({
  selector: 'app-password-field',
  standalone: true,
  imports: [TextInputComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './password-field.component.html',
  styleUrl: './password-field.component.css',
})
export class PasswordFieldComponent {
  readonly value = model<string>('');
  readonly revealed = model<boolean>(false);
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string>('');
  readonly error = input<string>('');
  readonly required = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly autocomplete = input<string>('current-password');

  protected readonly inputType = computed(() => (this.revealed() ? 'text' : 'password'));
  protected readonly toggleLabel = computed(() => (this.revealed() ? LABEL_HIDE : LABEL_SHOW));
  protected readonly toggleText = computed(() => (this.revealed() ? 'Ocultar' : 'Mostrar'));
  protected readonly toggleState = computed(() => (this.disabled() ? 'disabled' : 'idle'));

  protected toggle(): void {
    this.revealed.update((current) => !current);
  }
}
