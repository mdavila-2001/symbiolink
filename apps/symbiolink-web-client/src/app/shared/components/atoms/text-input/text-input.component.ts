import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { describedByFor, FieldShellComponent } from '../field-shell/field-shell.component';

export type TextInputType = 'text' | 'email' | 'password' | 'url';

@Component({
  selector: 'app-text-input',
  standalone: true,
  imports: [FieldShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './text-input.component.html',
  styleUrls: ['../control.css', './text-input.component.css'],
})
export class TextInputComponent {
  readonly value = model<string>('');
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string>('');
  readonly error = input<string>('');
  readonly required = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly placeholder = input<string>('');
  readonly type = input<TextInputType>('text');
  readonly autocomplete = input<string>('off');
  readonly maxLength = input<number | undefined>();

  protected readonly isInvalid = computed(() => this.error().length > 0);
  protected readonly describedBy = computed(() =>
    describedByFor({ fieldId: this.fieldId(), hint: this.hint(), error: this.error() }),
  );

  protected onInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      this.value.set(target.value);
    }
  }
}
