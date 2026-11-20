import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { UserProfileSummary } from '../../../../core/models/bio-link.model';
import { AvatarComponent } from '../../../../shared/components/atoms/avatar/avatar.component';

/** Portada de la fachada pública: avatar, nombre y rol; sin controles de dueño. */
@Component({
  selector: 'app-public-profile-header',
  standalone: true,
  imports: [AvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './public-profile-header.component.html',
  styleUrls: ['../public-hero.css', './public-profile-header.component.css'],
})
export class PublicProfileHeaderComponent {
  readonly profile = input.required<UserProfileSummary>();

  protected readonly bioLine = computed<string>(() => {
    const role = this.profile().roleTitle.trim();
    const bio = this.profile().bio.trim();
    if (role.length > 0 && bio.length > 0) {
      return `${role}. ${bio}`;
    }
    return role || bio;
  });
}
