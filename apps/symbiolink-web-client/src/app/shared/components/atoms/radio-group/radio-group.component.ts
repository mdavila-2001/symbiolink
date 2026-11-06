import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { RadioOption } from '../atoms.model';
import { describedByFor, errorIdFor, hintIdFor } from '../field-shell/field-shell.component';

@Component({
  selector: 'app-radio-group',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './radio-group.component.html',
  styleUrls: ['../choice.css', './radio-group.component.css'],
})
export class RadioGroupComponent {
  readonly value = model<string>('');
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly options = input.required<readonly RadioOption[]>();
  readonly hint = input<string>('');
  readonly error = input<string>('');
  readonly disabled = input<boolean>(false);

  protected readonly isInvalid = computed(() => this.error().length > 0);
  protected readonly hintId = computed(() => hintIdFor(this.fieldId()));
  protected readonly errorId = computed(() => errorIdFor(this.fieldId()));
  protected readonly describedBy = computed(() =>
    describedByFor({ fieldId: this.fieldId(), hint: this.hint(), error: this.error() }),
  );

  protected optionId(option: RadioOption): string {
    return `${this.fieldId()}-${option.value}`;
  }
}
