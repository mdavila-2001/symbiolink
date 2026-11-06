import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { RegisterCredentialsCommand } from '../../../../core/models/bio-link.model';
import {
  MIN_DISPLAY_NAME_LENGTH,
  MIN_PASSWORD_LENGTH,
  USERNAME_PATTERN,
} from '../../../../core/models/credentials-policy.model';
import { publicProfileLabel } from '../../../../core/models/public-site.model';
import { InteractiveState } from '../../../../shared/components/atoms/atoms.model';
import { ChipComponent } from '../../../../shared/components/atoms/chip/chip.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { FormActionsComponent } from '../../../../shared/components/molecules/form-actions/form-actions.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { PasswordFieldComponent } from '../../../../shared/components/molecules/password-field/password-field.component';
import { PasswordStrengthMeterComponent } from '../../../../shared/components/molecules/password-strength-meter/password-strength-meter.component';

const USERNAME_RULE = 'Usa de 3 a 30 caracteres: minúsculas, números, puntos, guiones o guiones bajos.';

@Component({
  selector: 'app-register-form',
  standalone: true,
  imports: [
    ChipComponent,
    FormActionsComponent,
    PanelComponent,
    PasswordFieldComponent,
    PasswordStrengthMeterComponent,
    TextInputComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register-form.component.html',
  styleUrl: './register-form.component.css',
})
export class RegisterFormComponent {
  /** `loading` bloquea el envío mientras el contenedor espera la respuesta; `disabled` lo apaga. */
  readonly state = input<InteractiveState>('idle');
  readonly registerSubmitted = output<RegisterCredentialsCommand>();
  readonly switchToLoginRequested = output<void>();

  protected readonly displayName = signal<string>('');
  protected readonly username = signal<string>('');
  protected readonly email = signal<string>('');
  protected readonly password = signal<string>('');

  private readonly passwordLength = computed<number>(() => this.password().trim().length);
  private readonly usernameIsValid = computed<boolean>(() => USERNAME_PATTERN.test(this.username().trim()));

  protected readonly usernameHint = computed<string>(
    () => `Letras minúsculas, números, puntos o guiones (3 a 30 caracteres). Ruta: ${publicProfileLabel(this.username())}`,
  );
  protected readonly usernameError = computed<string>(() =>
    this.username().length > 0 && !this.usernameIsValid() ? USERNAME_RULE : '',
  );
  protected readonly passwordHint = computed<string>(
    () => `Mínimo ${MIN_PASSWORD_LENGTH} caracteres para hash Argon2id (${this.passwordLength()}/${MIN_PASSWORD_LENGTH}).`,
  );
  protected readonly submitLabel = computed<string>(() => {
    const username = this.username().trim();
    return username ? `Crear cuenta y reclamar @${username}` : 'Crear cuenta y reclamar identificador';
  });

  private readonly isFormValid = computed<boolean>(
    () =>
      this.displayName().trim().length >= MIN_DISPLAY_NAME_LENGTH &&
      this.usernameIsValid() &&
      this.email().includes('@') &&
      this.passwordLength() >= MIN_PASSWORD_LENGTH,
  );

  protected readonly primaryState = computed<InteractiveState>(() => {
    if (this.state() !== 'idle') {
      return this.state();
    }
    return this.isFormValid() ? 'idle' : 'disabled';
  });

  protected submitRegistration(event: Event): void {
    event.preventDefault();
    if (this.primaryState() !== 'idle') {
      return;
    }
    this.registerSubmitted.emit({
      email: this.email().trim(),
      password: this.password(),
      username: this.username().trim(),
      displayName: this.displayName().trim(),
    });
  }

  protected requestLoginView(): void {
    this.switchToLoginRequested.emit();
  }
}
