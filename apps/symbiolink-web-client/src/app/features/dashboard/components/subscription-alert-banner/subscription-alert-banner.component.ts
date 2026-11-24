import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { formatIsoDateOnly } from '../../../../core/models/plan.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { PanelComponent, type PanelTone } from '../../../../shared/components/molecules/panel/panel.component';

/**
 * Banner accesible (`role="status"`, `aria-live="polite"`) para avisos del ciclo de vida
 * de la suscripción (`PAST_DUE` y cancelación programada a fin de ciclo).
 * Nunca inventa fechas ni días restantes si el backend aún no los proporciona.
 */
@Component({
  selector: 'app-subscription-alert-banner',
  standalone: true,
  imports: [PanelComponent, BadgeComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './subscription-alert-banner.component.html',
  styleUrl: './subscription-alert-banner.component.css',
})
export class SubscriptionAlertBannerComponent {
  readonly isPastDue = input.required<boolean>();
  readonly pastDueDaysRemaining = input<number | undefined>(undefined);
  readonly isCancelAtPeriodEnd = input<boolean>(false);
  readonly currentPeriodEnd = input<string | undefined>(undefined);

  readonly manageSubscriptionRequested = output<void>();
  /** Solo en PAST_DUE: paga el mes siguiente del plan actual durante la gracia. */
  readonly renewRequested = output<void>();

  protected readonly isVisible = computed<boolean>(
    () => this.isPastDue() || this.isCancelAtPeriodEnd(),
  );

  protected readonly panelTone = computed<PanelTone>(() =>
    this.isPastDue() ? 'warning' : 'subtle',
  );

  protected readonly badgeTone = computed<'warning' | 'accent'>(() =>
    this.isPastDue() ? 'warning' : 'accent',
  );

  protected readonly badgeLabel = computed<string>(() =>
    this.isPastDue() ? 'PAST_DUE' : 'Cancelación a fin de ciclo',
  );

  protected readonly alertTitle = computed<string>(() =>
    this.isPastDue()
      ? 'Suscripción en periodo de gracia por impago'
      : 'Tu suscripción terminará al finalizar el ciclo',
  );

  protected readonly alertDescription = computed<string>(() => {
    const cancelNotice = this.isCancelAtPeriodEnd()
      ? this.buildCancelAtPeriodEndMessage(this.currentPeriodEnd())
      : undefined;
    if (!this.isPastDue()) {
      return cancelNotice ?? this.buildCancelAtPeriodEndMessage(undefined);
    }
    const pastDueNotice = this.buildPastDueMessage(this.pastDueDaysRemaining());
    return cancelNotice ? `${pastDueNotice} Además, ${cancelNotice}` : pastDueNotice;
  });

  private buildPastDueMessage(daysRemaining: number | undefined): string {
    if (daysRemaining !== undefined) {
      return `Te quedan ${daysRemaining} días de gracia antes de que tu cuenta vuelva al Plan Básico con ajuste de beneficios.`;
    }
    return 'Tu mes pagado terminó sin un nuevo pago. Conservas tus beneficios durante el periodo de gracia de 7 días; renueva para no volver al Plan Básico.';
  }

  private buildCancelAtPeriodEndMessage(periodEnd: string | undefined): string {
    const formatted = formatIsoDateOnly(periodEnd);
    if (formatted !== undefined) {
      return `Tu plan termina el ${formatted}. Conservarás tus beneficios hasta esa fecha y no se realizará un nuevo cobro.`;
    }
    return 'Tu suscripción está marcada para finalizar al cierre del ciclo de facturación actual.';
  }
}
