import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

const HINT_SUFFIX = '-hint';
const ERROR_SUFFIX = '-error';

export interface FieldMessages {
  readonly fieldId: string;
  readonly hint: string;
  readonly error: string;
}

export function hintIdFor(fieldId: string): string {
  return `${fieldId}${HINT_SUFFIX}`;
}

export function errorIdFor(fieldId: string): string {
  return `${fieldId}${ERROR_SUFFIX}`;
}

/** Id que debe ir en `aria-describedby` del control; el error reemplaza a la ayuda. */
export function describedByFor(messages: FieldMessages): string | undefined {
  if (messages.error.length > 0) {
    return errorIdFor(messages.fieldId);
  }
  return messages.hint.length > 0 ? hintIdFor(messages.fieldId) : undefined;
}

@Component({
  selector: 'app-field-shell',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './field-shell.component.html',
  styleUrl: './field-shell.component.css',
})
export class FieldShellComponent {
  readonly fieldId = input.required<string>();
  readonly label = input.required<string>();
  readonly hint = input<string>('');
  readonly error = input<string>('');
  readonly required = input<boolean>(false);

  protected readonly hintId = computed(() => hintIdFor(this.fieldId()));
  protected readonly errorId = computed(() => errorIdFor(this.fieldId()));
}
