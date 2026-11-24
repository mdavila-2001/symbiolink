import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SourceIconComponent } from '../../atoms/source-icon/source-icon.component';

export type LinkRowDensity = 'comfortable' | 'compact';

/**
 * Fila de enlace de la Zona A: `<a href>` real (rastreable y renderizado en servidor) con los tokens
 * `--theme-*` del perfil. El espejo del dashboard la reutiliza en tiempo real.
 */
@Component({
  selector: 'app-public-link-row',
  standalone: true,
  imports: [SourceIconComponent],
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
  readonly featured = input<boolean>(false);
  readonly iconKey = input<string | null | undefined>(null);
  readonly iconUrl = input<string | null | undefined>(null);
  readonly brandColor = input<string | null | undefined>(null);

  protected readonly hasSourceIcon = computed<boolean>(
    () => (this.iconKey()?.trim().length ?? 0) > 0 || (this.iconUrl()?.trim().length ?? 0) > 0,
  );
}
