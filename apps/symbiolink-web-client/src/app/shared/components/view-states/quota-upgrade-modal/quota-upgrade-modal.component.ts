import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import {
  PlanCode,
  PRO_PLAN_UPGRADE_LABEL,
  QuotaLockContext,
  UPGRADE_TARGET_PLAN,
} from '../../../../core/models/view-state.model';
import { ButtonComponent } from '../../atoms/button/button.component';
import { ChipComponent } from '../../atoms/chip/chip.component';
import { PanelComponent } from '../../molecules/panel/panel.component';

/** Aviso en línea (no interrumpe la tarea) de que una acción excede la cuota del plan actual. */
@Component({
  selector: 'app-quota-upgrade-modal',
  standalone: true,
  imports: [ButtonComponent, ChipComponent, PanelComponent],
  host: { role: 'region', '[attr.aria-label]': 'quotaContext().title' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quota-upgrade-modal.component.html',
  styleUrl: './quota-upgrade-modal.component.css',
})
export class QuotaUpgradeModalComponent {
  readonly quotaContext = input.required<QuotaLockContext>();
  readonly upgradeRequested = output<PlanCode>();
  readonly dismissed = output<void>();

  protected readonly upgradeLabel = PRO_PLAN_UPGRADE_LABEL;

  requestPlanUpgrade(): void {
    this.upgradeRequested.emit(UPGRADE_TARGET_PLAN);
  }

  dismissNotice(): void {
    this.dismissed.emit();
  }
}
