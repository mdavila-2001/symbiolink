import { ChangeDetectionStrategy, Component } from '@angular/core';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';

export interface PlanTierConfig {
  readonly code: 'BASICO' | 'PRO' | 'ENTERPRISE';
  readonly name: string;
  readonly priceLabel: string;
  readonly maxProfiles: number;
  readonly maxActiveLinks: number;
  readonly premiumTemplates: boolean;
  readonly removeBranding: boolean;
  readonly scheduledLinks: boolean;
}

const TIERS_CONFIG: readonly PlanTierConfig[] = [
  {
    code: 'BASICO',
    name: 'Plan Básico',
    priceLabel: '$0.00 / mes',
    maxProfiles: 1,
    maxActiveLinks: 5,
    premiumTemplates: false,
    removeBranding: false,
    scheduledLinks: false,
  },
  {
    code: 'PRO',
    name: 'Plan Pro',
    priceLabel: '$9.99 / mes',
    maxProfiles: 10,
    maxActiveLinks: -1, // Ilimitado
    premiumTemplates: true,
    removeBranding: true,
    scheduledLinks: true,
  },
  {
    code: 'ENTERPRISE',
    name: 'Plan Enterprise',
    priceLabel: '$29.99 / mes',
    maxProfiles: 20,
    maxActiveLinks: -1, // Ilimitado
    premiumTemplates: true,
    removeBranding: true,
    scheduledLinks: true,
  },
];

@Component({
  selector: 'app-admin-plans-tab',
  standalone: true,
  imports: [BadgeComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin-plans-tab.component.html',
  styleUrl: './admin-plans-tab.component.css',
})
export class AdminPlansTabComponent {
  protected readonly tiers = TIERS_CONFIG;

  protected formatLimit(limit: number): string {
    return limit === -1 ? 'Ilimitados' : String(limit);
  }
}
