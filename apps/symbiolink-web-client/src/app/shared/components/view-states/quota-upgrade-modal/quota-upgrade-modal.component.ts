import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { PlanCode, QuotaLockContext } from '../../../../core/models/view-state.model';

@Component({
  selector: 'app-quota-upgrade-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './quota-upgrade-modal.component.html',
  styleUrl: './quota-upgrade-modal.component.css',
})
export class QuotaUpgradeModalComponent {
  readonly quotaContext = input.required<QuotaLockContext>();
  readonly upgradeRequested = output<PlanCode>();
  readonly dismissed = output<void>();

  requestPlanUpgrade(): void {
    this.upgradeRequested.emit('PRO');
  }

  dismissNotice(): void {
    this.dismissed.emit();
  }
}
