import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DEFAULT_PUBLIC_USERNAME } from '../../../../core/models/public-site.model';
import { PublicLinkRowComponent } from '../../../../shared/components/molecules/public-link-row/public-link-row.component';

/** Aviso de perfil suspendido: contenido estático con dos salidas como enlaces reales. */
@Component({
  selector: 'app-suspended-profile-notice',
  standalone: true,
  imports: [PublicLinkRowComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './suspended-profile-notice.component.html',
  styleUrls: ['../public-hero.css', './suspended-profile-notice.component.css'],
})
export class SuspendedProfileNoticeComponent {
  readonly username = input.required<string>();

  protected readonly examplePath = `/${DEFAULT_PUBLIC_USERNAME}`;
}
