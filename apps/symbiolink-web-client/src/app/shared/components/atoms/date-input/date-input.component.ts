import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';
import { DatePickerDialogComponent } from '../date-picker-dialog/date-picker-dialog.component';
import { describedByFor, FieldShellComponent } from '../field-shell/field-shell.component';
import { currentIsoDate, parseIsoDate } from './calendar-grid.model';

const DISPLAY_FORMAT = new Intl.DateTimeFormat('es-BO', { dateStyle: 'long', timeZone: 'UTC' });

@Component({
  selector: 'app-date-input',
  standalone: true,
  imports: [FieldShellComponent, DatePickerDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './date-input.component.html',
  styleUrls: ['../control.css', './date-input.component.css'],
})
export class DateInputComponent {
  readonly value = model<string>('');
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string>('');
  readonly error = input<string>('');
  readonly required = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly today = input<string>(currentIsoDate());
  readonly placeholder = input<string>('Selecciona una fecha');

  private readonly picker = viewChild.required(DatePickerDialogComponent);

  protected readonly pickerOpen = signal(false);
  protected readonly isInvalid = computed(() => this.error().length > 0);
  protected readonly describedBy = computed(() =>
    describedByFor({ fieldId: this.fieldId(), hint: this.hint(), error: this.error() }),
  );
  protected readonly displayText = computed(() => {
    const parsed = parseIsoDate(this.value());
    return parsed === undefined ? '' : DISPLAY_FORMAT.format(new Date(`${this.value()}T00:00:00Z`));
  });

  /** Abre el calendario; público para que el showcase lo muestre abierto en la captura. */
  openPicker(): void {
    if (this.disabled()) {
      return;
    }
    this.pickerOpen.set(true);
    this.picker().open();
  }

  protected onDateSelected(iso: string): void {
    this.value.set(iso);
    this.pickerOpen.set(false);
  }
}
