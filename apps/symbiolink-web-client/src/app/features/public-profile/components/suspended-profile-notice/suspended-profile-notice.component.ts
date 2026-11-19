import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { PublicLinkRowComponent } from '../../../../shared/components/molecules/public-link-row/public-link-row.component';

export type UnavailableProfileReason = 'NOT_FOUND' | 'SUSPENDED';

/** Aviso de perfil no disponible (404 no encontrado o 410 suspendido): sin fuga de datos privados. */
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
  readonly reason = input<UnavailableProfileReason>('SUSPENDED');
}
