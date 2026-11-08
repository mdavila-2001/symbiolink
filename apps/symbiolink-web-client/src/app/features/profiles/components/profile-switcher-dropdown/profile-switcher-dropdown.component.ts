import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  AccountQuotaSummary,
  ProfileId,
  UserProfileSummary,
} from '../../../../core/models/bio-link.model';
import { quotaLimitLabel } from '../../../../core/models/plan.model';
import { publicProfileLabel } from '../../../../core/models/public-site.model';
import { SelectOption } from '../../../../shared/components/atoms/atoms.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { SelectComponent } from '../../../../shared/components/atoms/select/select.component';

/** Resumen del perfil activo, cuota de perfiles y selector cuando la cuenta tiene más de un perfil. */
@Component({
  selector: 'app-profile-switcher-dropdown',
  standalone: true,
  imports: [BadgeComponent, SelectComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile-switcher-dropdown.component.html',
  styleUrl: './profile-switcher-dropdown.component.css',
})
export class ProfileSwitcherDropdownComponent {
  readonly profiles = input.required<readonly UserProfileSummary[]>();
  readonly activeProfile = input.required<UserProfileSummary>();
  readonly quota = input.required<AccountQuotaSummary>();

  readonly profileSelected = output<ProfileId>();
  readonly createProfileRequested = output<void>();

  protected readonly maxProfilesLabel = computed<string>(() => quotaLimitLabel(this.quota().maxProfiles));

  protected readonly publicLabel = computed(() =>
    publicProfileLabel(this.activeProfile().username),
  );
  protected readonly profileOptions = computed<readonly SelectOption[]>(() =>
    this.profiles().map((item) => ({
      value: item.id,
      label: `${item.displayName} (${item.username})`,
    })),
  );

  protected selectProfile(profileId: ProfileId): void {
    if (profileId) {
      this.profileSelected.emit(profileId);
    }
  }
}
