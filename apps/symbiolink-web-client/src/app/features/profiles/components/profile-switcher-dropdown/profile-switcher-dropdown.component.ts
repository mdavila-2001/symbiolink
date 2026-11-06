import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AccountQuotaSummary, ProfileId, UserProfileSummary } from '../../../../core/models/bio-link.model';
import { publicProfileLabel } from '../../../../core/models/public-site.model';
import { SelectOption, Tone } from '../../../../shared/components/atoms/atoms.model';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { ChipComponent } from '../../../../shared/components/atoms/chip/chip.component';
import { SelectComponent } from '../../../../shared/components/atoms/select/select.component';

interface StatusChip {
  readonly label: string;
  readonly tone: Tone;
}

const ACTIVE_STATUS: StatusChip = { label: 'Activo', tone: 'success' };
const SUSPENDED_STATUS: StatusChip = { label: 'Suspendido', tone: 'warning' };

@Component({
  selector: 'app-profile-switcher-dropdown',
  standalone: true,
  imports: [ButtonComponent, ChipComponent, SelectComponent],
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

  protected readonly publicAddress = computed(() => publicProfileLabel(this.activeProfile().username));
  protected readonly statusChip = computed(() =>
    this.activeProfile().status === 'ACTIVE' ? ACTIVE_STATUS : SUSPENDED_STATUS,
  );
  protected readonly quotaLabel = computed(() => `${this.quota().usedProfiles} / ${this.quota().maxProfiles}`);
  protected readonly profileOptions = computed<readonly SelectOption[]>(() =>
    this.profiles().map((profile) => ({ value: profile.id, label: `${profile.displayName} (@${profile.username})` })),
  );
}
