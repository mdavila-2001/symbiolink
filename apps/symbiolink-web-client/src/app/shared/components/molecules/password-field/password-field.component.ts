import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  signal,
} from '@angular/core';
import { InteractiveState } from '../../atoms/atoms.model';
import { ButtonComponent } from '../../atoms/button/button.component';
import { TextInputComponent } from '../../atoms/text-input/text-input.component';

@Component({
  selector: 'app-password-field',
  standalone: true,
  imports: [ButtonComponent, TextInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './password-field.component.html',
  styleUrl: './password-field.component.css',
})
export class PasswordFieldComponent {
  readonly value = model<string>('');
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string>('');
  readonly error = input<string>('');
  readonly required = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly autocomplete = input<string>('current-password');

  protected readonly revealed = signal(false);
  protected readonly inputType = computed(() => (this.revealed() ? 'text' : 'password'));
  protected readonly toggleLabel = computed(() => (this.revealed() ? 'Ocultar' : 'Mostrar'));
  protected readonly toggleAriaLabel = computed(() => `${this.toggleLabel()} ${this.label()}`);
  protected readonly toggleState = computed<InteractiveState>(() => (this.disabled() ? 'disabled' : 'idle'));

  protected toggleReveal(): void {
    this.revealed.update((current) => !current);
  }
}

