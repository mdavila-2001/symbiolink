export type InteractiveState = 'idle' | 'loading' | 'disabled';

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export type ControlSize = 'sm' | 'md';

export interface TabItem {
  readonly id: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export interface SelectOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean;
}

export type RadioOption = SelectOption;

export interface PhoneValue {
  readonly iso2: string;
  readonly nationalNumber: string;
}

/** Enfoca el primer elemento de `host` que cumpla `selector`; si no hay ninguno, no hace nada. */
export function focusElement(host: ParentNode, selector: string): void {
  const target = host.querySelector(selector);
  if (target instanceof HTMLElement) {
    target.focus();
  }
}
