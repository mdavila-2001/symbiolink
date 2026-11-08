import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { InteractiveState } from '../atoms.model';
import { SpinnerComponent } from '../spinner/spinner.component';

@Component({
  selector: 'app-switch',
  standalone: true,
  imports: [SpinnerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './switch.component.html',
  styleUrl: './switch.component.css',
})
export class SwitchComponent {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly checked = input<boolean>(false);
  readonly state = input<InteractiveState>('idle');

  readonly toggleRequested = output<void>();

  protected readonly isLoading = computed(() => this.state() === 'loading');
  protected readonly isDisabled = computed(() => this.state() === 'disabled');

  protected requestToggle(): void {
    if (this.state() === 'idle') {
      this.toggleRequested.emit();
    }
  }
}
