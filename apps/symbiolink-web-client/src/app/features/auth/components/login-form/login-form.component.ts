import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LoginCredentialsCommand } from '../../../core/models/bio-link.model';

@Component({
  selector: 'app-login-form',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="sl-panel" (ngSubmit)="submitLogin()" novalidate>
      <div class="sl-panel-header">
        <div>
          <h2 class="sl-panel-title">Iniciar sesión en el estudio</h2>
          <p class="sl-panel-description">
            Autenticación asimétrica RSA con verificación de lista negra JTI en Redis.
          </p>
        </div>
        <span class="sl-chip sl-chip-neutral">Acceso seguro</span>
      </div>

      <div class="sl-field-group">
        <label class="sl-field-label" for="login-email">Correo electrónico</label>
        <input
          id="login-email"
          name="email"
          type="email"
          class="sl-input"
          [ngModel]="email()"
          (ngModelChange)="email.set($event)"
          aria-describedby="login-email-hint"
          required
        />
        <span id="login-email-hint" class="sl-field-hint">
          Introduce el correo asociado a tus perfiles de SymbioLink.
        </span>
      </div>

      <div class="sl-field-group">
        <label class="sl-field-label" for="login-password">Contraseña</label>
        <input
          id="login-password"
          name="password"
          type="password"
          class="sl-input"
          [ngModel]="password()"
          (ngModelChange)="password.set($event)"
          aria-describedby="login-password-hint"
          required
        />
        <span id="login-password-hint" class="sl-field-hint">
          Tu sesión se almacena con identificadores JTI revocables al instante.
        </span>
      </div>

      <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-top: 24px;">
        <button type="submit" class="sl-btn sl-btn-primary" [disabled]="submitting() || !canSubmit()">
          Entrar al panel de creador
        </button>
        <button type="button" class="sl-btn sl-btn-secondary" (click)="requestRegisterView()">
          Crear nueva cuenta
        </button>
      </div>
    </form>
  `,
})
export class LoginFormComponent {
  readonly submitting = input<boolean>(false);
  readonly loginSubmitted = output<LoginCredentialsCommand>();
  readonly switchToRegisterRequested = output<void>();

  readonly email = signal<string>('valeria.montes@symbiolink.io');
  readonly password = signal<string>('Argon2id-Secure-Passphrase-2026!');

  readonly canSubmit = computed<boolean>(
    () => this.email().includes('@') && this.password().trim().length >= 8,
  );

  submitLogin(): void {
    if (!this.canSubmit()) {
      return;
    }
    this.loginSubmitted.emit({
      email: this.email().trim(),
      password: this.password(),
    });
  }

  requestRegisterView(): void {
    this.switchToRegisterRequested.emit();
  }
}
