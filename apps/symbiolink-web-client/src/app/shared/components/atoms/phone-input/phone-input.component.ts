import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { PhoneValue } from '../atoms.model';
import { describedByFor, FieldShellComponent } from '../field-shell/field-shell.component';
import {
  COUNTRY_DIAL_CODES,
  DEFAULT_PHONE_VALUE,
  findDialCode,
  flagFileFor,
} from './country-dial-codes.model';

const COLLATION_LOCALE = 'es';
const NON_DIGITS = /\D/g;

interface CountryOption {
  readonly iso2: string;
  readonly label: string;
}

function buildCountryOptions(): readonly CountryOption[] {
  const names = new Intl.DisplayNames([COLLATION_LOCALE], { type: 'region' });
  return COUNTRY_DIAL_CODES.map((country) => ({
    iso2: country.iso2,
    label: `${names.of(country.iso2) ?? country.iso2} (+${country.dialCode})`,
  })).sort((a, b) => a.label.localeCompare(b.label, COLLATION_LOCALE));
}

const COUNTRY_OPTIONS = buildCountryOptions();

@Component({
  selector: 'app-phone-input',
  standalone: true,
  imports: [FieldShellComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './phone-input.component.html',
  styleUrls: ['../control.css', './phone-input.component.css'],
})
export class PhoneInputComponent {
  readonly value = model<PhoneValue>(DEFAULT_PHONE_VALUE);
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string>('');
  readonly error = input<string>('');
  readonly required = input<boolean>(false);
  readonly disabled = input<boolean>(false);
  readonly countryLabel = input<string>('País');

  protected readonly countryOptions = COUNTRY_OPTIONS;
  protected readonly isInvalid = computed(() => this.error().length > 0);
  protected readonly dialCode = computed(() => findDialCode(this.value().iso2));
  protected readonly flagSrc = computed(() => `assets/flags/${flagFileFor(this.value().iso2)}.svg`);
  protected readonly describedBy = computed(() =>
    describedByFor({ fieldId: this.fieldId(), hint: this.hint(), error: this.error() }),
  );

  protected onCountryChange(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement) {
      this.value.update((current) => ({ ...current, iso2: target.value }));
    }
  }

  protected onNumberInput(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLInputElement) {
      const digits = target.value.replace(NON_DIGITS, '');
      target.value = digits;
      this.value.update((current) => ({ ...current, nationalNumber: digits }));
    }
  }
}
