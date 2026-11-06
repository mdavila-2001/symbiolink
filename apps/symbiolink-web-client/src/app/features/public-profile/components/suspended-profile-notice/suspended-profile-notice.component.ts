import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { DEFAULT_PUBLIC_USERNAME } from '../../../../core/models/public-site.model';
import { PublicLinkButtonComponent } from '../../../../shared/components/molecules/public-link-button/public-link-button.component';

@Component({
  selector: 'app-suspended-profile-notice',
  standalone: true,
  imports: [PublicLinkButtonComponent],
  host: { class: 'sl-motion-item' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './suspended-profile-notice.component.html',
  styleUrls: ['../public-hero.css', './suspended-profile-notice.component.css'],
})
export class SuspendedProfileNoticeComponent {
  readonly username = input.required<string>();

  protected readonly sampleProfileRoute = `/${DEFAULT_PUBLIC_USERNAME}`;
}
