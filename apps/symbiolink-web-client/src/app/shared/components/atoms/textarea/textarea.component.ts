import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { describedByFor, FieldShellComponent } from '../field-shell/field-shell.component';

const DEFAULT_ROWS = 4;

@Component({
  selector: 'app-textarea',
  standalone: true,
  imports: [FieldShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './textarea.component.html',
  styleUrls: ['../control.css', './textarea.component.css'],
})
export class TextareaComponent {
  readonly value = model<string>('');
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string>('');
  readonly error = input<string>('');
  readonly required = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly placeholder = input<string>('');
  readonly rows = input<number>(DEFAULT_ROWS);
  readonly maxLength = input<number | undefined>();

  protected readonly isInvalid = computed(() => this.error().length > 0);
  protected readonly describedBy = computed(() =>
    describedByFor({ fieldId: this.fieldId(), hint: this.hint(), error: this.error() }),
  );

  protected onInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLTextAreaElement) {
      this.value.set(target.value);
    }
  }
}
