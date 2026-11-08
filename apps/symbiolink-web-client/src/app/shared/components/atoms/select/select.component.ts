import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { SelectOption } from '../atoms.model';
import { describedByFor, FieldShellComponent } from '../field-shell/field-shell.component';

@Component({
  selector: 'app-select',
  standalone: true,
  imports: [FieldShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './select.component.html',
  styleUrls: ['../control.css', './select.component.css'],
})
export class SelectComponent {
  readonly value = model<string>('');
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly options = input.required<readonly SelectOption[]>();
  readonly placeholder = input<string>('Selecciona una opción');
  readonly hint = input<string>('');
  readonly error = input<string>('');
  readonly required = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  protected readonly isInvalid = computed(() => this.error().length > 0);
  protected readonly isEmpty = computed(() => this.value() === '');
  protected readonly describedBy = computed(() =>
    describedByFor({ fieldId: this.fieldId(), hint: this.hint(), error: this.error() }),
  );

  protected onChange(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      this.value.set(target.value);
    }
  }
}
