import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { RegisterCredentialsCommand } from '../../../../core/models/bio-link.model';
import {
  MIN_DISPLAY_NAME_LENGTH,
  MIN_PASSWORD_LENGTH,
  MIN_USERNAME_LENGTH,
} from '../../../../core/models/credentials-policy.model';
import { publicProfileLabel } from '../../../../core/models/public-site.model';
import { InteractiveState } from '../../../../shared/components/atoms/atoms.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { FormActionsComponent } from '../../../../shared/components/molecules/form-actions/form-actions.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { PasswordFieldComponent } from '../../../../shared/components/molecules/password-field/password-field.component';
import { PasswordStrengthMeterComponent } from '../../../../shared/components/molecules/password-strength-meter/password-strength-meter.component';

/** Formulario de alta: Dumb, valida con la política de credenciales y emite el comando de registro. */
@Component({
  selector: 'app-register-form',
  standalone: true,
  imports: [
    PanelComponent,
    BadgeComponent,
    TextInputComponent,
    PasswordFieldComponent,
    PasswordStrengthMeterComponent,
    FormActionsComponent,
    ButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './register-form.component.html',
  styleUrl: './register-form.component.css',
})
export class RegisterFormComponent {
  readonly submitting = input<boolean>(false);
  readonly registerSubmitted = output<RegisterCredentialsCommand>();
  readonly switchToLoginRequested = output<void>();

  protected readonly displayName = signal<string>('');
  protected readonly username = signal<string>('');
  protected readonly email = signal<string>('');
  protected readonly password = signal<string>('');

  private readonly passwordLength = computed<number>(() => this.password().trim().length);

  private readonly isFormValid = computed<boolean>(
    () =>
      this.displayName().trim().length >= MIN_DISPLAY_NAME_LENGTH &&
      this.username().trim().length >= MIN_USERNAME_LENGTH &&
      this.email().includes('@') &&
      this.passwordLength() >= MIN_PASSWORD_LENGTH,
  );

  protected readonly usernameHint = computed<string>(
    () =>
      `Letras minúsculas, números, puntos o guiones (3 a 30 caracteres). Ruta: ${publicProfileLabel(this.username())}`,
  );

  protected readonly passwordHint = computed<string>(() => {
    const status =
      this.passwordLength() >= MIN_PASSWORD_LENGTH
        ? 'Entropía óptima verificada'
        : `Requiere al menos ${MIN_PASSWORD_LENGTH} caracteres`;
    return `Mínimo ${MIN_PASSWORD_LENGTH} caracteres para hash Argon2id (${this.passwordLength()}/${MIN_PASSWORD_LENGTH} · ${status}).`;
  });

  protected readonly submitLabel = computed<string>(() =>
    this.username().trim() ? `Crear cuenta y reclamar @${this.username().trim()}` : 'Crear cuenta',
  );

  protected readonly submitState = computed<InteractiveState>(() => {
    if (this.submitting()) {
      return 'loading';
    }
    return this.isFormValid() ? 'idle' : 'disabled';
  });

  protected submitRegistration(event: Event): void {
    event.preventDefault();
    if (!this.isFormValid()) {
      return;
    }
    this.registerSubmitted.emit({
      email: this.email().trim(),
      password: this.password(),
      username: this.username().trim(),
      displayName: this.displayName().trim(),
    });
  }
}
