import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  AccountQuotaSummary,
  ProfileId,
  UserProfileSummary,
} from '../../../../core/models/bio-link.model';
import {
  STUDIO_SECTION_TABS,
  StudioSectionTab,
} from '../../../../core/models/studio.model';
import { ViewState } from '../../../../core/models/view-state.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { LinkButtonComponent } from '../../../../shared/components/atoms/link-button/link-button.component';
import { BrandComponent } from '../../../../shared/components/molecules/brand/brand.component';
import { ViewStateInspectorComponent } from '../../../../shared/components/molecules/view-state-inspector/view-state-inspector.component';
import { ProfileSwitcherDropdownComponent } from '../../../profiles/components/profile-switcher-dropdown/profile-switcher-dropdown.component';

interface NavItem {
  readonly id: StudioSectionTab;
  readonly label: string;
  readonly detail: string;
}

/** Barra lateral del estudio: marca, perfil activo, secciones, inspector temporal y enlaces de salida. */
@Component({
  selector: 'app-dashboard-navbar',
  standalone: true,
  imports: [
    BrandComponent,
    ProfileSwitcherDropdownComponent,
    BadgeComponent,
    ViewStateInspectorComponent,
    LinkButtonComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard-navbar.component.html',
  styleUrl: './dashboard-navbar.component.css',
})
export class DashboardNavbarComponent {
  readonly profiles = input.required<readonly UserProfileSummary[]>();
  readonly activeProfile = input.required<UserProfileSummary>();
  readonly quota = input.required<AccountQuotaSummary>();
  readonly activeTab = input.required<StudioSectionTab>();
  readonly currentViewState = input.required<ViewState>();
  readonly catalogSize = input.required<number>();

  readonly tabSelected = output<StudioSectionTab>();
  readonly profileSelected = output<ProfileId>();
  readonly createProfileRequested = output<void>();
  readonly viewStateSelected = output<ViewState>();

  protected readonly navItems = computed<readonly NavItem[]>(() => {
    const details: Readonly<Record<StudioSectionTab, string>> = {
      LINKS: `${this.quota().usedActiveLinks}/${this.quota().maxActiveLinks}`,
      THEMES: String(this.catalogSize()),
    };
    return STUDIO_SECTION_TABS.map((tab) => ({ ...tab, detail: details[tab.id] }));
  });
}
