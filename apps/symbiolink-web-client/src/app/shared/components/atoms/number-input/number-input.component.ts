import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  input,
  model,
  viewChild,
} from '@angular/core';
import { describedByFor, FieldShellComponent } from '../field-shell/field-shell.component';

@Component({
  selector: 'app-number-input',
  standalone: true,
  imports: [FieldShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './number-input.component.html',
  styleUrls: ['../control.css', './number-input.component.css'],
})
export class NumberInputComponent {
  readonly value = model<number | undefined>();
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string>('');
  readonly error = input<string>('');
  readonly required = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly placeholder = input<string>('');
  readonly min = input<number | undefined>();
  readonly max = input<number | undefined>();
  readonly step = input<number>(1);

  private readonly control = viewChild.required<ElementRef<HTMLInputElement>>('control');

  protected readonly isInvalid = computed(() => this.error().length > 0);
  protected readonly describedBy = computed(() =>
    describedByFor({ fieldId: this.fieldId(), hint: this.hint(), error: this.error() }),
  );
  protected readonly inputMode = computed(() =>
    Number.isInteger(this.step()) ? 'numeric' : 'decimal',
  );

  constructor() {
    afterRenderEffect(() => this.syncNativeValue(this.value()));
  }

  protected onInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      const parsed = target.valueAsNumber;
      this.value.set(Number.isNaN(parsed) ? undefined : parsed);
    }
  }

  /** Escribe en el control solo si el modelo cambió por fuera; así no borra un "7." a medio teclear. */
  private syncNativeValue(model: number | undefined): void {
    const element = this.control().nativeElement;
    const shown = element.valueAsNumber;
    const matches = model === undefined ? Number.isNaN(shown) : shown === model;
    if (!matches) {
      element.value = model === undefined ? '' : String(model);
    }
  }
}
