import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type PanelTone = 'default' | 'subtle' | 'warning' | 'danger';

/**
 * Superficie con cabecera opcional. Ranuras: `[panelActions]` (derecha de la cabecera), contenido
 * por defecto (cuerpo) y `[panelFooter]` (pie). Sin tarjetas anidadas: el contenido va plano.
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
