import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  PlanCode,
  PRO_MONTHLY_PRICE_LABEL,
  QuotaLockContext,
  ULTRA_MONTHLY_PRICE_LABEL,
  UPGRADE_TARGET_PLAN,
} from '../../../../core/models/view-state.model';
import { BadgeComponent } from '../../atoms/badge/badge.component';
import { ButtonComponent } from '../../atoms/button/button.component';
import { PanelComponent } from '../../molecules/panel/panel.component';

/**
 * Restricción de cuota (HTTP 403): panel de aviso en el flujo de la página, no una superposición modal,
 * porque es una rama del `@switch` de estados de vista.
 */
@Component({
  selector: 'app-quota-upgrade-modal',
  standalone: true,
  imports: [PanelComponent, BadgeComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quota-upgrade-modal.component.html',
  styleUrl: './quota-upgrade-modal.component.css',
})
export class QuotaUpgradeModalComponent {
  readonly quotaContext = input.required<QuotaLockContext>();
  readonly upgradeRequested = output<PlanCode>();
  readonly dismissed = output<void>();

  protected readonly proPrice = PRO_MONTHLY_PRICE_LABEL;
  protected readonly ultraPrice = ULTRA_MONTHLY_PRICE_LABEL;
  protected readonly showProUpgrade = computed<boolean>(
    () => this.quotaContext().currentPlan === 'BASICO',
  );
  protected readonly showUltraUpgrade = computed<boolean>(
    () => this.quotaContext().currentPlan !== 'ULTRA',
  );
  protected readonly dismissLabel = computed<string>(() =>
    this.quotaContext().currentPlan === 'BASICO' ? 'Continuar con Plan Básico' : 'Cerrar aviso',
  );

  protected requestUpgrade(plan: PlanCode = UPGRADE_TARGET_PLAN): void {
    this.upgradeRequested.emit(plan);
  }
}
