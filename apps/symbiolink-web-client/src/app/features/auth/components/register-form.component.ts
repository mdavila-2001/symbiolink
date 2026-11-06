import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RegisterCredentialsCommand } from '../../../core/models/bio-link.model';

const MIN_PASSWORD_LENGTH = 14;

@Component({
  selector: 'app-register-form',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <form class="sl-panel" (ngSubmit)="submitRegistration()" novalidate>
      <div class="sl-panel-header">
        <div>
          <h2 class="sl-panel-title">Crear cuenta y reclamar identificador</h2>
          <p class="sl-panel-description">
            Alta transaccional con Argon2id y aprovisionamiento automático del Plan Básico.
          </p>
        </div>
        <span class="sl-chip sl-chip-accent">Paso 1 de 1</span>
      </div>

      <div class="sl-field-group">
        <label class="sl-field-label" for="reg-display-name">Nombre público del perfil</label>
        <input
          id="reg-display-name"
          name="displayName"
          type="text"
          class="sl-input"
          [ngModel]="displayName()"
          (ngModelChange)="displayName.set($event)"
          aria-describedby="reg-display-name-hint"
          required
        />
        <span id="reg-display-name-hint" class="sl-field-hint">
          Aparecerá como titular principal en tu página pública.
        </span>
      </div>

      <div class="sl-field-group">
        <label class="sl-field-label" for="reg-username">Identificador único en URL</label>
        <input
          id="reg-username"
          name="username"
          type="text"
          class="sl-input"
          [ngModel]="username()"
          (ngModelChange)="username.set($event)"
          aria-describedby="reg-username-hint"
          required
        />
        <span id="reg-username-hint" class="sl-field-hint">
          Letras minúsculas, números, puntos o guiones (3 a 30 caracteres). Ruta: symbiolink.io/{{ username() }}
        </span>
      </div>

      <div class="sl-field-group">
        <label class="sl-field-label" for="reg-email">Correo electrónico corporativo o personal</label>
        <input
          id="reg-email"
          name="email"
          type="email"
          class="sl-input"
          [ngModel]="email()"
          (ngModelChange)="email.set($event)"
          aria-describedby="reg-email-hint"
          required
        />
        <span id="reg-email-hint" class="sl-field-hint">
          Formato estándar RFC 5322. Se emplea para emitir la sesión firmada con RSA.
        </span>
      </div>

      <div class="sl-field-group">
        <label class="sl-field-label" for="reg-password">Contraseña maestra</label>
        <input
          id="reg-password"
          name="password"
          type="password"
          class="sl-input"
          [ngModel]="password()"
          (ngModelChange)="password.set($event)"
          aria-describedby="reg-password-hint"
          required
        />
        <span id="reg-password-hint" class="sl-field-hint" class="sl-tabular">
          Mínimo 14 caracteres para hash Argon2id ({{ passwordLength() }}/14 caracteres · {{ entropyStatusLabel() }}).
        </span>
        <div
          style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 6px;"
          aria-hidden="true"
        >
          @for (segment of [1, 2, 3, 4]; track segment) {
            <span
              style="height: 6px; border-radius: 3px;"
              [style.background-color]="
                entropyLevel() >= segment ? 'var(--sl-color-success)' : 'var(--sl-color-border)'
              "
            ></span>
          }
        </div>
      </div>

      <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-top: 24px;">
        <button type="submit" class="sl-btn sl-btn-primary" [disabled]="submitting() || !isFormValid()">
          Crear cuenta y reclamar @{{ username() }}
        </button>
        <button type="button" class="sl-btn sl-btn-secondary" (click)="requestLoginView()">
          Ya tengo una cuenta
        </button>
      </div>
    </form>
  `,
})
export class RegisterFormComponent {
  readonly submitting = input<boolean>(false);
  readonly registerSubmitted = output<RegisterCredentialsCommand>();
  readonly switchToLoginRequested = output<void>();

  readonly displayName = signal<string>('Valeria Montes');
  readonly username = signal<string>('valeria.arch');
  readonly email = signal<string>('valeria.montes@symbiolink.io');
  readonly password = signal<string>('Argon2id-Secure-Passphrase-2026!');

  readonly passwordLength = computed<number>(() => this.password().trim().length);

  readonly entropyLevel = computed<number>(() => {
    const length = this.passwordLength();
    if (length >= MIN_PASSWORD_LENGTH) {
      return 4;
    }
    if (length >= 10) {
      return 3;
    }
    if (length >= 6) {
      return 2;
    }
    return length > 0 ? 1 : 0;
  });

  readonly entropyStatusLabel = computed<string>(() =>
    this.passwordLength() >= MIN_PASSWORD_LENGTH ? 'Entropía óptima verificada' : 'Requiere al menos 14 caracteres',
  );

  readonly isFormValid = computed<boolean>(
    () =>
      this.displayName().trim().length >= 2 &&
      this.username().trim().length >= 3 &&
      this.email().includes('@') &&
      this.passwordLength() >= MIN_PASSWORD_LENGTH,
  );

  submitRegistration(): void {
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

  requestLoginView(): void {
    this.switchToLoginRequested.emit();
  }
}
