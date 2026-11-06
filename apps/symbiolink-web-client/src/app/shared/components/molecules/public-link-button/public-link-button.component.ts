import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type LinkRowDensity = 'comfortable' | 'compact';

/**
 * Fila de enlace de la fachada pública (Zona A): solo usa variables `--theme-*`. Es un `<a href>` real
 * sin `preventDefault` para que la navegación funcione en SSR y sin JavaScript; el clic lo registra el
 * servidor en la redirección `/go/:slug`. El título es texto, no un encabezado: la página conserva su único `<h1>`.
 */
@Component({
  selector: 'app-public-link-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './public-link-button.component.html',
  styleUrl: './public-link-button.component.css',
})
export class PublicLinkButtonComponent {
  readonly href = input.required<string>();
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  /** Segunda línea en negrita, p. ej. la ventana horaria de disponibilidad. */
  readonly meta = input<string>('');
  readonly actionLabel = input<string>('');
  readonly density = input<LinkRowDensity>('comfortable');
}
