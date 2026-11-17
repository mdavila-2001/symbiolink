import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { formatMinorAmount } from '../../../../core/models/payment-api.model';
import type { RefundEstimate } from '../../../../core/models/plan.model';
import type { PlanCode } from '../../../../core/models/view-state.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';

/**
 * Modal de gestión del ciclo de vida de la suscripción y estimación de reembolso (US-12, US-17).
 * - Diferencia estrictamente la cancelación a fin de ciclo del downgrade inmediato.
 * - Mantiene deshabilitadas las acciones pendientes de endpoints en `ms-plan` (T-04.3) y `ms-payment` (T-04.5).
 */
@Component({
  selector: 'app-subscription-lifecycle-modal',
  standalone: true,
  imports: [PanelComponent, BadgeComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './subscription-lifecycle-modal.component.html',
  styleUrl: './subscription-lifecycle-modal.component.css',
})
export class SubscriptionLifecycleModalComponent {
  readonly isOpen = input.required<boolean>();
  readonly currentPlan = input.required<PlanCode>();
  readonly currentPeriodEnd = input<string | undefined>(undefined);
  readonly isCancelAtPeriodEnd = input<boolean>(false);
  readonly refundEstimate = input<RefundEstimate | undefined>(undefined);
  readonly currency = input<string>('USD');

  readonly closed = output<void>();

  protected readonly planBadgeLabel = computed<string>(() => `Plan ${this.currentPlan()}`);

  protected readonly periodEndSummary = computed<string>(() => {
    const end = this.currentPeriodEnd();
    if (end !== undefined) {
      return `Fin del ciclo actual: ${end}. Conservarás todos tus beneficios hasta esa fecha.`;
    }
    return 'Fecha de cierre de ciclo pendiente de sincronización con ms-plan (T-04.2).';
  });

  protected readonly hasRefundEstimate = computed<boolean>(
    () => this.refundEstimate() !== undefined,
  );

  protected readonly estimatedRefundAmountLabel = computed<string>(() => {
    const estimate = this.refundEstimate();
    if (!estimate) {
      return 'N/D';
    }
    return formatMinorAmount(estimate.refundMinor, this.currency());
  });

  protected readonly paidAmountLabel = computed<string>(() => {
    const estimate = this.refundEstimate();
    if (!estimate) {
      return 'N/D';
    }
    return formatMinorAmount(estimate.amountMinor, this.currency());
  });

  protected readonly usedDaysLabel = computed<string>(() => {
    const estimate = this.refundEstimate();
    return estimate ? `${estimate.usedDays} día(s) desde paidAt` : 'Sin registro de paidAt en sesión';
  });

  protected readonly policyBadgeLabel = computed<string>(() => {
    const estimate = this.refundEstimate();
    if (!estimate) {
      return 'Fórmula PO: 100% <= 48h | Prorrateo 30d';
    }
    return this.describePolicy(estimate.policy);
  });

  protected handleClose(): void {
    this.closed.emit();
  }

  private describePolicy(policy: RefundEstimate['policy']): string {
    if (policy === 'FULL_100_PERCENT') {
      return 'Ventana <= 48h (100% íntegro)';
    }
    if (policy === 'PRORATED') {
      return 'Prorrateo (30 días)';
    }
    return 'Ciclo consumido (>= 30 días)';
  }
}
