import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type LinkRowDensity = 'comfortable' | 'compact';

/**
 * Fila de enlace de la Zona A: `<a href>` real (rastreable y renderizado en servidor) con los tokens
 * `--theme-*` del perfil. El espejo del dashboard la reutiliza dentro de un marco `inert`.
 */
@Component({
  selector: 'app-public-link-row',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './public-link-row.component.html',
  styleUrl: './public-link-row.component.css',
})
export class PublicLinkRowComponent {
  readonly href = input.required<string>();
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  /** Línea en negrita bajo el subtítulo (por ejemplo, el horario de disponibilidad). */
  readonly meta = input<string>('');
  readonly actionLabel = input<string>('');
  readonly density = input<LinkRowDensity>('comfortable');
  readonly external = input<boolean>(false);
}
