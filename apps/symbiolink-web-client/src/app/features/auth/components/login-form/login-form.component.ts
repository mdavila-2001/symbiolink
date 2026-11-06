import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { LoginCredentialsCommand } from '../../../../core/models/bio-link.model';
import { InteractiveState } from '../../../../shared/components/atoms/atoms.model';
import { ChipComponent } from '../../../../shared/components/atoms/chip/chip.component';
import { TextInputComponent } from '../../../../shared/components/atoms/text-input/text-input.component';
import { FormActionsComponent } from '../../../../shared/components/molecules/form-actions/form-actions.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { PasswordFieldComponent } from '../../../../shared/components/molecules/password-field/password-field.component';

@Component({
  selector: 'app-login-form',
  standalone: true,
  imports: [ChipComponent, FormActionsComponent, PanelComponent, PasswordFieldComponent, TextInputComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login-form.component.html',
  styleUrl: './login-form.component.css',
})
export class LoginFormComponent {
  /** `loading` bloquea el envío mientras el contenedor espera la respuesta; `disabled` lo apaga. */
  readonly state = input<InteractiveState>('idle');
  readonly loginSubmitted = output<LoginCredentialsCommand>();
  readonly switchToRegisterRequested = output<void>();

  protected readonly email = signal<string>('');
  protected readonly password = signal<string>('');

  private readonly canSubmit = computed<boolean>(
    () => this.email().includes('@') && this.password().trim().length > 0,
  );

  protected readonly primaryState = computed<InteractiveState>(() => {
    if (this.state() !== 'idle') {
      return this.state();
    }
    return this.canSubmit() ? 'idle' : 'disabled';
  });

  protected submitLogin(event: Event): void {
    event.preventDefault();
    if (this.primaryState() !== 'idle') {
      return;
    }
    this.loginSubmitted.emit({ email: this.email().trim(), password: this.password() });
  }

  protected requestRegisterView(): void {
    this.switchToRegisterRequested.emit();
  }
}
