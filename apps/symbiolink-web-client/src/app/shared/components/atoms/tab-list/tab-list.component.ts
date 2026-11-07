import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  input,
  output,
} from '@angular/core';
import { focusElement, TabItem } from '../atoms.model';

const STEP_BY_KEY: ReadonlyMap<string, number> = new Map([
  ['ArrowRight', 1],
  ['ArrowLeft', -1],
]);
const KEY_HOME = 'Home';
const KEY_END = 'End';

/** Siguiente pestaña habilitada en `step` pasos (circular); si no hay otra, devuelve la actual. */
export function nextEnabledId(tabs: readonly TabItem[], current: string, step: number): string {
  const start = tabs.findIndex((tab) => tab.id === current);
  for (let offset = 1; offset <= tabs.length; offset += 1) {
    const index = (start + step * offset + tabs.length * offset) % tabs.length;
    if (tabs[index].disabled !== true) {
      return tabs[index].id;
    }
  }
  return current;
}

function edgeEnabledId(tabs: readonly TabItem[], fromEnd: boolean): string | undefined {
  const ordered = fromEnd ? [...tabs].reverse() : tabs;
  return ordered.find((tab) => tab.disabled !== true)?.id;
}

@Component({
  selector: 'app-tab-list',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './tab-list.component.html',
  styleUrl: './tab-list.component.css',
})
export class TabListComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly tabs = input.required<readonly TabItem[]>();
  readonly activeId = input.required<string>();
  readonly ariaLabel = input<string>('Pestañas');

  readonly tabSelected = output<string>();

  protected select(id: string): void {
    this.tabSelected.emit(id);
  }

  protected onKeydown(event: KeyboardEvent): void {
    const target = this.targetFor(event.key);
    if (target === undefined) {
      return;
    }
    event.preventDefault();
    this.select(target);
    focusElement(this.host.nativeElement, `[data-tab-id="${target}"]`);
  }

  private targetFor(key: string): string | undefined {
    if (key === KEY_HOME || key === KEY_END) {
      return edgeEnabledId(this.tabs(), key === KEY_END);
    }
    const step = STEP_BY_KEY.get(key);
    return step === undefined ? undefined : nextEnabledId(this.tabs(), this.activeId(), step);
  }
}
