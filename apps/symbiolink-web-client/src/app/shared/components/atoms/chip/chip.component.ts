import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { InteractiveState, Tone } from '../atoms.model';
import { SpinnerComponent } from '../spinner/spinner.component';

@Component({
  selector: 'app-chip',
  standalone: true,
  imports: [SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './chip.component.html',
  styleUrl: './chip.component.css',
})
export class ChipComponent {
  readonly label = input.required<string>();
  readonly tone = input<Tone>('neutral');
  readonly state = input<InteractiveState>('idle');
  readonly selectable = input<boolean>(false);
  readonly selected = input<boolean>(false);
  readonly removable = input<boolean>(false);
  readonly removeLabel = input<string>('Quitar');

  readonly toggleRequested = output<void>();
  readonly removeRequested = output<void>();

  protected readonly isLoading = computed(() => this.state() === 'loading');
  protected readonly isDisabled = computed(() => this.state() === 'disabled');
  protected readonly isBusyOrDisabled = computed(() => this.state() !== 'idle');

  protected requestToggle(): void {
    if (this.state() === 'idle') {
      this.toggleRequested.emit();
    }
  }

  protected requestRemove(): void {
    if (this.state() === 'idle') {
      this.removeRequested.emit();
    }
  }
}
