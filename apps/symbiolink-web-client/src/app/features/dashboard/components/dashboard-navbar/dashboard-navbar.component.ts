import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import {
  AccountQuotaSummary,
  ProfileId,
  UserProfileSummary,
} from '../../../../core/models/bio-link.model';
import { STUDIO_SECTION_TABS, StudioSectionTab } from '../../../../core/models/studio.model';
import { quotaLimitLabel } from '../../../../core/models/plan.model';
import { PlanCode } from '../../../../core/models/view-state.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { LinkButtonComponent } from '../../../../shared/components/atoms/link-button/link-button.component';
import { BrandComponent } from '../../../../shared/components/molecules/brand/brand.component';
import { ProfileSwitcherDropdownComponent } from '../../../profiles/components/profile-switcher-dropdown/profile-switcher-dropdown.component';

interface NavItem {
  readonly id: StudioSectionTab;
  readonly label: string;
  readonly detail: string;
}

/** Barra lateral arquitectónica del estudio: marca, perfil activo, secciones, plan y cierre de sesión. */
@Component({
  selector: 'app-dashboard-navbar',
  standalone: true,
  imports: [
    BrandComponent,
    ProfileSwitcherDropdownComponent,
    BadgeComponent,
    ButtonComponent,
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
  readonly activeRoute = input<'STUDIO' | 'STATS'>('STUDIO');
  readonly catalogSize = input.required<number>();
  readonly socialLinksCount = input<number>(0);
  readonly blocksCount = input<number>(0);
  readonly customTemplatesCount = input<number>(0);
  readonly isAdmin = input<boolean>(false);

  readonly tabSelected = output<StudioSectionTab>();
  readonly profileSelected = output<ProfileId>();
  readonly createProfileRequested = output<void>();
  readonly planChangeRequested = output<PlanCode>();
  readonly manageSubscriptionRequested = output<void>();
  readonly logoutRequested = output<void>();

  protected readonly mobileMenuOpen = signal(false);

  protected readonly navItems = computed<readonly NavItem[]>(() => {
    const customQuota = this.quota().maxCustomTemplates;
    const designDetail =
      customQuota === 0 || (customQuota === undefined && this.quota().planCode === 'BASICO')
        ? 'PRO'
        : `${this.customTemplatesCount()}/${quotaLimitLabel(customQuota ?? (this.quota().planCode === 'ULTRA' ? 5 : 1))}`;
    const details: Readonly<Record<StudioSectionTab, string>> = {
      LINKS: `${this.quota().usedActiveLinks}/${quotaLimitLabel(this.quota().maxActiveLinks)}`,
      BLOCKS: String(this.blocksCount()),
      THEMES: String(this.catalogSize()),
      DESIGN: designDetail,
      PROFILE: `${this.socialLinksCount()}/8`,
    };
    return STUDIO_SECTION_TABS.map((tab) => ({ ...tab, detail: details[tab.id] }));
  });

  protected readonly planChangeTarget = computed<PlanCode>(() =>
    this.quota().planCode === 'BASICO' ? 'PRO' : 'BASICO',
  );

  protected readonly planChangeLabel = computed<string>(() =>
    this.planChangeTarget() === 'PRO' ? 'Pasar al Plan Pro' : 'Volver al Plan Básico',
  );

  protected readonly showUltraOption = computed<boolean>(
    () => this.quota().planCode !== 'ULTRA',
  );

  protected toggleMobileMenu(): void {
    this.mobileMenuOpen.update((open) => !open);
  }

  protected selectTab(tab: StudioSectionTab): void {
    this.mobileMenuOpen.set(false);
    this.tabSelected.emit(tab);
  }
}
