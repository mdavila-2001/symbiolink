import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ControlSize } from '../atoms.model';
import { ButtonVariant } from '../button/button.component';

export type LinkButtonLayout = 'inline' | 'block';

/** Enlace con el aspecto de `app-button`: reutiliza su CSS para que ambos nunca diverjan. */
@Component({
  selector: 'app-link-button',
  standalone: true,
  imports: [RouterLink],
  host: { '[attr.data-layout]': 'layout()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './link-button.component.html',
  styleUrls: ['../button/button.component.css', './link-button.component.css'],
})
export class LinkButtonComponent {
  readonly routerLink = input.required<string | readonly string[]>();
  readonly variant = input<ButtonVariant>('secondary');
  readonly size = input<ControlSize>('md');
  readonly layout = input<LinkButtonLayout>('inline');
  /** Nombre accesible cuando el texto visible no basta. */
  readonly ariaLabel = input<string>('');
}
