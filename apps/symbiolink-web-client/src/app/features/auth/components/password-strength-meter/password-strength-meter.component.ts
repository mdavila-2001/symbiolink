import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MIN_PASSWORD_LENGTH } from '../../../../core/models/credentials-policy.model';

export type StrengthLevel = 0 | 1 | 2 | 3 | 4;

/** Caracteres extra sobre el mínimo que exige un símbolo para contar como contraseña fuerte. */
const STRONG_EXTRA_LENGTH = 4;
const MAX_LEVEL: StrengthLevel = 4;
const LEVEL_LABELS: readonly string[] = ['', 'Débil', 'Regular', 'Buena', 'Fuerte'];
const SEGMENTS: readonly number[] = [1, 2, 3, 4];

/** Un punto por criterio cumplido; por debajo de la longitud mínima el nivel nunca pasa de 1. */
export function passwordStrengthLevel(password: string, minLength: number): StrengthLevel {
  if (password.length === 0) {
    return 0;
  }
  if (password.length < minLength) {
    return 1;
  }
  const criteria = [
    true,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password) && password.length >= minLength + STRONG_EXTRA_LENGTH,
  ];
  const met = criteria.filter(Boolean).length;
  return Math.min(met, MAX_LEVEL) as StrengthLevel;
}

@Component({
  selector: 'app-password-strength-meter',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './password-strength-meter.component.html',
  styleUrl: './password-strength-meter.component.css',
})
export class PasswordStrengthMeterComponent {
  readonly password = input.required<string>();

  protected readonly segments = SEGMENTS;
  protected readonly maxLevel = MAX_LEVEL;
  protected readonly level = computed(() => passwordStrengthLevel(this.password(), MIN_PASSWORD_LENGTH));
  protected readonly label = computed(() => LEVEL_LABELS[this.level()]);
}
