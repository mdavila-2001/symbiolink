import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MIN_PASSWORD_LENGTH } from '../../../../core/models/credentials-policy.model';
import { passwordStrengthLevel, STRENGTH_LABELS } from './password-strength.model';

const SEGMENTS: readonly number[] = [0, 1, 2, 3];

/** Medidor de fuerza de 4 segmentos; expone `role="meter"` y repite la etiqueta como `aria-valuetext`. */
@Component({
  selector: 'app-password-strength-meter',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './password-strength-meter.component.html',
  styleUrl: './password-strength-meter.component.css',
})
export class PasswordStrengthMeterComponent {
  readonly password = input.required<string>();
  readonly minLength = input<number>(MIN_PASSWORD_LENGTH);

  protected readonly segments = SEGMENTS;
  protected readonly level = computed(() =>
    passwordStrengthLevel(this.password(), this.minLength()),
  );
  protected readonly label = computed(() => STRENGTH_LABELS[this.level()]);
}
