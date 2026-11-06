import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { UserProfileSummary } from '../../../../core/models/bio-link.model';
import { AvatarComponent } from '../../../../shared/components/atoms/avatar/avatar.component';

/** Cabecera de la fachada pública: foto, el único `<h1>` de la página y la biografía. Sin controles del dueño. */
@Component({
  selector: 'app-public-profile-header',
  standalone: true,
  imports: [AvatarComponent],
  host: { class: 'sl-motion-item' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './public-profile-header.component.html',
  styleUrls: ['../public-hero.css', './public-profile-header.component.css'],
})
export class PublicProfileHeaderComponent {
  readonly profile = input.required<UserProfileSummary>();
}
