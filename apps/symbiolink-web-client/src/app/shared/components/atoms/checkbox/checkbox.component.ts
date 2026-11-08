import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { errorIdFor } from '../field-shell/field-shell.component';

@Component({
  selector: 'app-checkbox',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './checkbox.component.html',
  styleUrls: ['../choice.css', './checkbox.component.css'],
})
export class CheckboxComponent {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly checked = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly error = input<string>('');

  readonly toggleRequested = output<void>();

  protected readonly isInvalid = computed(() => this.error().length > 0);
  protected readonly errorId = computed(() => errorIdFor(this.fieldId()));

  /** El estado lo gobierna el padre: se revierte el DOM y se pide el cambio. */
  protected onChange(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      target.checked = this.checked();
      this.toggleRequested.emit();
    }
  }
}
