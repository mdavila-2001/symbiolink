import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { InteractiveState } from '../../../../shared/components/atoms/atoms.model';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';

/** Reordenamiento accesible por teclado: sustituye al arrastrar y soltar sin dependencias. */
@Component({
  selector: 'app-reorder-handle',
  standalone: true,
  imports: [ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reorder-handle.component.html',
  styleUrl: './reorder-handle.component.css',
})
export class ReorderHandleComponent {
  readonly itemLabel = input.required<string>();
  readonly isFirst = input<boolean>(false);
  readonly isLast = input<boolean>(false);

  readonly moveUp = output<void>();
  readonly moveDown = output<void>();

  protected readonly upState = computed<InteractiveState>(() =>
    this.isFirst() ? 'disabled' : 'idle',
  );
  protected readonly downState = computed<InteractiveState>(() =>
    this.isLast() ? 'disabled' : 'idle',
  );
  protected readonly upAriaLabel = computed(() => `Subir posición de ${this.itemLabel()}`);
  protected readonly downAriaLabel = computed(() => `Bajar posición de ${this.itemLabel()}`);
}

