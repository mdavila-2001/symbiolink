import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AccountQuotaSummary } from '../../../../core/models/bio-link.model';
import { PlanCode, UPGRADE_TARGET_PLAN } from '../../../../core/models/view-state.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';

const MAX_PERCENT = 100;

/** Tarjeta de resumen de plan y cuotas del creador (C-v3). */
@Component({
  selector: 'app-plan-quota-summary-card',
  standalone: true,
  imports: [BadgeComponent, ButtonComponent, PanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './plan-quota-summary-card.component.html',
  styleUrl: './plan-quota-summary-card.component.css',
})
export class PlanQuotaSummaryCardComponent {
  readonly quota = input.required<AccountQuotaSummary>();

  readonly planChangeRequested = output<PlanCode>();
  readonly manageSubscriptionRequested = output<void>();

  protected readonly isBasicPlan = computed(() => this.quota().planCode === 'BASICO');
  protected readonly upgradeTarget = UPGRADE_TARGET_PLAN;

  protected readonly profilesLabel = computed(() =>
    this.formatUsage(this.quota().usedProfiles, this.quota().maxProfiles),
  );

  protected readonly linksLabel = computed(() =>
    this.formatUsage(this.quota().usedActiveLinks, this.quota().maxActiveLinks),
  );

  protected readonly profilesPercent = computed(() =>
    this.computePercent(this.quota().usedProfiles, this.quota().maxProfiles),
  );

  protected readonly linksPercent = computed(() =>
    this.computePercent(this.quota().usedActiveLinks, this.quota().maxActiveLinks),
  );

  private formatUsage(used: number, max: number): string {
    return Number.isFinite(max) ? `${used} / ${max}` : `${used} / Ilimitado`;
  }

  private computePercent(used: number, max: number): number {
    if (!Number.isFinite(max) || max <= 0) {
      return 0;
    }
    return Math.min(MAX_PERCENT, Math.round((used / max) * MAX_PERCENT));
  }
}
