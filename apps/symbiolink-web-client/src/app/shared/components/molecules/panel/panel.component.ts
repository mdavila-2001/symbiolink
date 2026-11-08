import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type PanelTone = 'default' | 'subtle' | 'warning' | 'danger';

/**
 * Tarjeta con cabecera opcional (título, descripción y ranura `[slot=actions]`) y pie `[slot=footer]`.
 * `tone` cubre el panel de mensaje tintado de los estados de vista.
 */
@Component({
  selector: 'app-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './panel.component.html',
  styleUrl: './panel.component.css',
})
export class PanelComponent {
  readonly title = input<string>('');
  readonly description = input<string>('');
  readonly tone = input<PanelTone>('default');
}
