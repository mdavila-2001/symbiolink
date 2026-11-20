import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { LoginCredentialsCommand } from '../../../../core/models/bio-link.model';
import { InteractiveState, SelectOption } from '../../../../shared/components/atoms/atoms.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { CheckboxComponent } from '../../../../shared/components/atoms/checkbox/checkbox.component';
import { SelectComponent } from '../../../../shared/components/atoms/select/select.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { FormActionsComponent } from '../../../../shared/components/molecules/form-actions/form-actions.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { PasswordFieldComponent } from '../../../../shared/components/molecules/password-field/password-field.component';

const MIN_LOGIN_PASSWORD_LENGTH = 8;
const LOGIN_DESTINATION_OPTIONS: readonly SelectOption[] = [
  { value: '/dashboard', label: 'Estudio principal (Enlaces)' },
  { value: '/dashboard/stats', label: 'Analíticas y estadísticas' },
  { value: '/dashboard?tab=themes', label: 'Catálogo de temas' },
];

/** Formulario de acceso al estudio: Dumb, emite el comando de credenciales o el pedido de cambiar a registro. */
@Component({
  selector: 'app-login-form',
  standalone: true,
  imports: [
    PanelComponent,
    BadgeComponent,
    TextInputComponent,
    SelectComponent,
    CheckboxComponent,
    PasswordFieldComponent,
    FormActionsComponent,
    ButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login-form.component.html',
  styleUrl: './login-form.component.css',
})
export class LoginFormComponent {
  readonly submitting = input<boolean>(false);
  readonly loginSubmitted = output<LoginCredentialsCommand>();
  readonly destinationSelected = output<string>();
  readonly switchToRegisterRequested = output<void>();

  protected readonly email = signal<string>('');
  protected readonly password = signal<string>('');
  protected readonly rememberSession = signal<boolean>(true);
  protected readonly targetDestination = signal<string>('/dashboard');
  protected readonly destinationOptions = LOGIN_DESTINATION_OPTIONS;

  private readonly canSubmit = computed<boolean>(
    () => this.email().includes('@') && this.password().trim().length >= MIN_LOGIN_PASSWORD_LENGTH,
  );

  protected readonly submitState = computed<InteractiveState>(() => {
    if (this.submitting()) {
      return 'loading';
    }
    return this.canSubmit() ? 'idle' : 'disabled';
  });

  protected toggleRememberSession(): void {
    this.rememberSession.update((current) => !current);
  }

  protected submitLogin(event: Event): void {
    event.preventDefault();
    if (!this.canSubmit()) {
      return;
    }
    this.destinationSelected.emit(this.targetDestination());
    this.loginSubmitted.emit({ email: this.email().trim(), password: this.password() });
  }
}
