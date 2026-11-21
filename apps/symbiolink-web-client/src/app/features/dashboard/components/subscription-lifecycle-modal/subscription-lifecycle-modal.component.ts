import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { formatMinorAmount } from '../../../../core/models/payment-api.model';
import { formatIsoDateOnly, type RefundEstimate } from '../../../../core/models/plan.model';
import type { PlanCode } from '../../../../core/models/view-state.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';

type PendingLifecycleAction = 'CANCEL' | 'REFUND' | undefined;

/**
 * Modal de gestión del ciclo de vida de la suscripción y reembolsos (US-12, US-17).
 * - Diferencia estrictamente la cancelación a fin de ciclo del downgrade inmediato.
 * - Solicita confirmación explícita antes de cancelar al cierre de ciclo o ejecutar el reembolso.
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
  readonly isSubmitting = input<boolean>(false);
  readonly isLoadingPayment = input<boolean>(false);

  readonly closed = output<void>();
  readonly cancelSubscriptionRequested = output<void>();
  readonly refundRequested = output<void>();

  protected readonly pendingAction = signal<PendingLifecycleAction>(undefined);

  protected readonly isPaidPlan = computed<boolean>(() => this.currentPlan() !== 'BASICO');
  protected readonly planBadgeLabel = computed<string>(() => `Plan ${this.currentPlan()}`);

  protected readonly cancelSectionBadge = computed<string>(() => {
    if (!this.isPaidPlan()) return 'Solo planes pagados';
    return this.isCancelAtPeriodEnd() ? 'Cancelación programada' : 'Renovación activa';
  });

  protected readonly cancelSectionBadgeTone = computed<'neutral' | 'warning' | 'accent'>(() => {
    if (!this.isPaidPlan()) return 'neutral';
    return this.isCancelAtPeriodEnd() ? 'warning' : 'accent';
  });

  protected readonly periodEndSummary = computed<string>(() => {
    if (!this.isPaidPlan()) {
      return 'El Plan Básico es gratuito y no tiene ciclo de facturación activo para cancelar.';
    }
    const end = formatIsoDateOnly(this.currentPeriodEnd());
    if (this.isCancelAtPeriodEnd()) {
      return end !== undefined
        ? `Tu plan termina el ${end}. Conservarás todos tus beneficios hasta esa fecha sin nuevos cobros.`
        : 'Tu cancelación ya está programada para el cierre del ciclo actual.';
    }
    return end !== undefined
      ? `Fin del ciclo actual: ${end}. Si cancelas, conservarás todos tus beneficios hasta esa fecha.`
      : 'Al cancelar conservarás todos tus beneficios hasta el cierre del periodo de facturación actual.';
  });

  protected readonly canCancelAtPeriodEnd = computed<boolean>(
    () => this.isPaidPlan() && !this.isCancelAtPeriodEnd(),
  );

  protected readonly hasRefundEstimate = computed<boolean>(
    () => this.refundEstimate() !== undefined,
  );

  protected readonly canRequestRefund = computed<boolean>(
    () => this.isPaidPlan() && (this.refundEstimate()?.eligible ?? false),
  );

  protected readonly estimatedRefundAmountLabel = computed<string>(() => {
    const estimate = this.refundEstimate();
    return estimate ? formatMinorAmount(estimate.refundMinor, this.currency()) : 'N/D';
  });

  protected readonly paidAmountLabel = computed<string>(() => {
    const estimate = this.refundEstimate();
    return estimate ? formatMinorAmount(estimate.amountMinor, this.currency()) : 'N/D';
  });

  protected readonly usedDaysLabel = computed<string>(() => {
    const estimate = this.refundEstimate();
    return estimate
      ? `${estimate.usedDays} día(s) desde el pago confirmado`
      : 'Sin registro de pago confirmado';
  });

  protected readonly policyBadgeLabel = computed<string>(() => {
    const estimate = this.refundEstimate();
    return estimate ? this.describePolicy(estimate.policy) : '100 % <= 48 h · Prorrateo 30 días';
  });

  protected readonly actionButtonState = computed<'idle' | 'loading'>(() =>
    this.isSubmitting() ? 'loading' : 'idle',
  );

  protected requestCancelConfirmation(): void {
    this.pendingAction.set('CANCEL');
  }

  protected requestRefundConfirmation(): void {
    this.pendingAction.set('REFUND');
  }

  protected dismissConfirmation(): void {
    this.pendingAction.set(undefined);
  }

  protected confirmAction(): void {
    const action = this.pendingAction();
    this.pendingAction.set(undefined);
    if (action === 'CANCEL') {
      this.cancelSubscriptionRequested.emit();
    } else if (action === 'REFUND') {
      this.refundRequested.emit();
    }
  }

  protected handleClose(): void {
    this.pendingAction.set(undefined);
    this.closed.emit();
  }

  private describePolicy(policy: RefundEstimate['policy']): string {
    if (policy === 'FULL_100_PERCENT') return 'Ventana <= 48h (100% íntegro)';
    if (policy === 'PRORATED') return 'Prorrateo (30 días)';
    return 'Ciclo consumido (>= 30 días)';
  }
}
