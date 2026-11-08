import {
  afterNextRender,
  DestroyRef,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { focusElement } from '../atoms.model';
import { ButtonComponent } from '../button/button.component';
import {
  addDays,
  buildMonthGrid,
  DAYS_PER_WEEK,
  formatIsoDate,
  MAX_AGE_YEARS,
  MONTHS_PER_YEAR,
  parseIsoDate,
  weekdayHeaders,
  weekdayOf,
} from '../date-input/calendar-grid.model';

const LOCALE = 'es';
const KEY_HOME = 'Home';
const KEY_END = 'End';
const KEY_DELTAS: ReadonlyMap<string, number> = new Map([
  ['ArrowLeft', -1],
  ['ArrowRight', 1],
  ['ArrowUp', -DAYS_PER_WEEK],
  ['ArrowDown', DAYS_PER_WEEK],
]);

const MONTH_FORMAT = new Intl.DateTimeFormat(LOCALE, { month: 'long', timeZone: 'UTC' });
const FULL_DATE_FORMAT = new Intl.DateTimeFormat(LOCALE, { dateStyle: 'full', timeZone: 'UTC' });
const MONTH_NAMES: readonly string[] = Array.from({ length: MONTHS_PER_YEAR }, (_, month) =>
  MONTH_FORMAT.format(new Date(Date.UTC(2024, month, 1))),
);

let nextPickerId = 0;

@Component({
  selector: 'app-date-picker-dialog',
  standalone: true,
  imports: [ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './date-picker-dialog.component.html',
  styleUrl: './date-picker-dialog.component.css',
})
export class DatePickerDialogComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly value = input<string>('');
  readonly today = input.required<string>();
  readonly title = input<string>('Elige tu fecha de nacimiento');

  readonly dateSelected = output<string>();
  readonly dismissed = output<void>();

  protected readonly titleId = `date-picker-title-${nextPickerId++}`;
  protected readonly monthNames = MONTH_NAMES;
  protected readonly headers = weekdayHeaders(LOCALE);

  private readonly viewIso = signal<string | undefined>(undefined);
  private readonly focusedIso = signal<string | undefined>(undefined);

  protected readonly view = computed(() => {
    const parsed = parseIsoDate(this.viewIso() ?? this.today());
    return { year: parsed?.year ?? 0, monthIndex: (parsed?.month ?? 1) - 1 };
  });
  protected readonly focused = computed(() => this.focusedIso() ?? this.today());
  protected readonly grid = computed(() =>
    buildMonthGrid(this.view().year, this.view().monthIndex),
  );
  protected readonly years = computed(() => {
    const todayYear = parseIsoDate(this.today())?.year ?? 0;
    return Array.from({ length: MAX_AGE_YEARS + 1 }, (_, offset) => todayYear - offset);
  });

  constructor() {
    afterNextRender(() => this.listenForBackdropClicks());
  }

  /** Abre el diálogo modal; solo debe llamarse desde un manejador de evento (SSR). */
  open(): void {
    const start = parseIsoDate(this.value()) === undefined ? this.today() : this.value();
    this.moveTo(start);
    this.dialog().nativeElement.showModal();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }

  protected onClose(): void {
    this.dismissed.emit();
  }

  protected selectDay(iso: string): void {
    this.dateSelected.emit(iso);
    this.close();
  }

  protected onMonthChange(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      this.showMonth(this.view().year, Number(target.value));
    }
  }

  protected onYearChange(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      this.showMonth(Number(target.value), this.view().monthIndex);
    }
  }

  protected onGridKeydown(event: KeyboardEvent): void {
    const target = this.targetFor(event.key);
    if (target === undefined) {
      return;
    }
    event.preventDefault();
    this.moveTo(target > this.today() ? this.today() : target);
  }

  protected dayLabel(iso: string): string {
    return FULL_DATE_FORMAT.format(new Date(`${iso}T00:00:00Z`));
  }

  /** El clic en el fondo se escucha aquí: Esc ya cierra de forma nativa, así que no hace falta un equivalente de teclado. */
  private listenForBackdropClicks(): void {
    const element = this.dialog().nativeElement;
    const onClick = (event: MouseEvent): void => {
      if (event.target === element) {
        this.close();
      }
    };
    element.addEventListener('click', onClick);
    this.destroyRef.onDestroy(() => element.removeEventListener('click', onClick));
  }

  private targetFor(key: string): string | undefined {
    const current = this.focused();
    if (key === KEY_HOME) {
      return addDays(current, -weekdayOf(current));
    }
    if (key === KEY_END) {
      return addDays(current, DAYS_PER_WEEK - 1 - weekdayOf(current));
    }
    const delta = KEY_DELTAS.get(key);
    return delta === undefined ? undefined : addDays(current, delta);
  }

  private showMonth(year: number, monthIndex: number): void {
    const firstOfMonth = formatIsoDate({ year, month: monthIndex + 1, day: 1 });
    this.viewIso.set(firstOfMonth);
    this.focusedIso.set(firstOfMonth);
  }

  private moveTo(iso: string): void {
    const parsed = parseIsoDate(iso);
    this.viewIso.set(formatIsoDate({ year: parsed?.year ?? 0, month: parsed?.month ?? 1, day: 1 }));
    this.focusedIso.set(iso);
    afterNextRender(() => focusElement(this.host.nativeElement, `button[data-iso="${iso}"]`), {
      injector: this.injector,
    });
  }
}
