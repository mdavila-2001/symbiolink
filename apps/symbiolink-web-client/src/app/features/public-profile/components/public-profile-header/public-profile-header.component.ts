import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { SocialChannelItem, UserProfileSummary } from '../../../../core/models/bio-link.model';
import { AvatarComponent } from '../../../../shared/components/atoms/avatar/avatar.component';
import { SourceIconComponent } from '../../../../shared/components/atoms/source-icon/source-icon.component';

/** Portada de la fachada pública: avatar, nombre, bio y barra compacta de canales sociales. */
@Component({
  selector: 'app-public-profile-header',
  standalone: true,
  imports: [AvatarComponent, SourceIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './public-profile-header.component.html',
  styleUrls: ['../public-hero.css', './public-profile-header.component.css'],
})
export class PublicProfileHeaderComponent {
  readonly profile = input.required<UserProfileSummary>();
  readonly socialChannels = input<readonly SocialChannelItem[]>([]);

  protected readonly bioLine = computed<string>(() => {
    const role = this.profile().roleTitle.trim();
    const bio = this.profile().bio.trim();
    if (role.length > 0 && bio.length > 0) {
      return `${role}. ${bio}`;
    }
    return role || bio;
  });
}
