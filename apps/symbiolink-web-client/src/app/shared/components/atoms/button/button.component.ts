import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { ControlSize, InteractiveState } from '../atoms.model';
import { SpinnerComponent } from '../spinner/spinner.component';

export type ButtonVariant = 'primary' | 'secondary' | 'tertiary' | 'danger';
export type ButtonLayout = 'inline' | 'block';

@Component({
  selector: 'app-button',
  standalone: true,
  imports: [SpinnerComponent],
  host: { '[attr.data-layout]': 'layout()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './button.component.html',
  styleUrl: './button.component.css',
})
export class ButtonComponent {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ControlSize>('md');
  readonly layout = input<ButtonLayout>('inline');
  readonly state = input<InteractiveState>('idle');
  readonly type = input<'button' | 'submit'>('button');
  readonly loadingLabel = input<string>('Procesando');
  /** Nombre accesible cuando el texto visible no basta (p. ej. "Eliminar <título>"). */
  readonly ariaLabel = input<string>('');
  /** Estado de un botón de alternancia (p. ej. mostrar/ocultar); sin valor no expone `aria-pressed`. */
  readonly ariaPressed = input<boolean | undefined>();

  readonly pressed = output<void>();

  protected readonly isDisabled = computed(() => this.state() === 'disabled');
  protected readonly isLoading = computed(() => this.state() === 'loading');

  protected handleClick(event: Event): void {
    if (this.state() !== 'idle') {
      event.preventDefault();
      return;
    }
    this.pressed.emit();
  }
}
