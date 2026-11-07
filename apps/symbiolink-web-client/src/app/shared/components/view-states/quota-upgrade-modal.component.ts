import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { PlanCode, QuotaLockContext } from '../../../core/models/view-state.model';

@Component({
  selector: 'app-quota-upgrade-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="sl-panel"
      role="dialog"
      aria-modal="false"
      [attr.aria-label]="quotaContext().title"
      style="background-color: var(--sl-color-warning-surface); padding: 24px;"
    >
      <div class="sl-panel-header">
        <div>
          <span class="sl-chip sl-chip-warning">Restricción de cuota · HTTP 403</span>
          <h2 class="sl-panel-title" style="margin-top: 10px; font-size: 1.25rem;">
            {{ quotaContext().title }}
          </h2>
        </div>
        <span class="sl-chip sl-chip-neutral">Plan actual: {{ quotaContext().currentPlan }}</span>
      </div>

      <p style="font-size: 0.9375rem; color: var(--sl-color-ink); margin-bottom: 16px;">
        {{ quotaContext().detail }}
      </p>

      <div
        style="
          background-color: var(--sl-color-surface);
          border-radius: var(--sl-radius-sm);
          padding: 16px;
          margin-bottom: 20px;
        "
      >
        <p style="font-size: 0.875rem; font-weight: 600; color: var(--sl-color-ink);">
          Uso registrado: {{ quotaContext().currentUsageLabel }}
        </p>
        <p style="font-size: 0.875rem; color: var(--sl-color-ink-secondary); margin-top: 6px;">
          {{ quotaContext().proBenefitLabel }}
        </p>
      </div>

      <div style="display: flex; flex-wrap: wrap; gap: 12px;">
        <button type="button" class="sl-btn sl-btn-primary" (click)="requestPlanUpgrade()">
          Actualizar a Plan Pro ($6.99/mes)
        </button>
        <button type="button" class="sl-btn sl-btn-secondary" (click)="dismissNotice()">
          Continuar con Plan Básico
        </button>
      </div>
    </section>
  `,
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
