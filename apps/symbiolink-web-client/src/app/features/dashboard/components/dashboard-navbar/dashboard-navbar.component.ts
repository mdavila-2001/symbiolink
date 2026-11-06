import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AccountQuotaSummary, ProfileId, UserProfileSummary } from '../../../../core/models/bio-link.model';
import { STUDIO_SECTION_TABS, StudioSectionTab } from '../../../../core/models/studio.model';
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

@Component({
  selector: 'app-dashboard-navbar',
  standalone: true,
  imports: [
    BadgeComponent,
    BrandComponent,
    LinkButtonComponent,
    ProfileSwitcherDropdownComponent,
    ViewStateInspectorComponent,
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
  /** Cantidad de temas del catálogo que muestra el contador de la sección de temas. */
  readonly catalogSize = input.required<number>();

  readonly tabSelected = output<StudioSectionTab>();
  readonly profileSelected = output<ProfileId>();
  readonly createProfileRequested = output<void>();
  readonly viewStateSelected = output<ViewState>();

  protected readonly navItems = computed<readonly NavItem[]>(() => {
    const quota = this.quota();
    const details: Readonly<Record<StudioSectionTab, string>> = {
      LINKS: `${quota.usedActiveLinks}/${quota.maxActiveLinks}`,
      THEMES: String(this.catalogSize()),
    };
    return STUDIO_SECTION_TABS.map((tab) => ({ ...tab, detail: details[tab.id] }));
  });
}
