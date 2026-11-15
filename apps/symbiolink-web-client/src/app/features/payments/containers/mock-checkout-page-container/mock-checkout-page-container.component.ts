import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  formatMinorAmount,
  type MockOutcomeType,
  type PaidPlanCode,
  type PaymentStatusResponse,
} from '../../../../core/models/payment-api.model';
import { isRfc9457ProblemError, localProblem } from '../../../../core/models/problem-details.model';
import { type ProblemDetails } from '../../../../core/models/view-state.model';
import { PaymentApiClient } from '../../../../core/services/payment-api.client';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { PageHeaderComponent } from '../../../../shared/components/molecules/page-header/page-header.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { ProblemDetailsBannerComponent } from '../../../../shared/components/view-states';

const FALLBACK_PLAN: PaidPlanCode = 'PRO';
const FALLBACK_CURRENCY = 'USD';
const HTTP_CLIENT_ERROR = 400;
const MISSING_PAYMENT_CODE = 'ERR_PAYMENT_ID_MISSING_400';

/** Simulador interactivo de checkout mock (`T-03.4`): dispara `POST /api/v1/payments/:id/mock-outcome`. */
@Component({
  selector: 'app-mock-checkout-page-container',
  standalone: true,
  imports: [
    RouterLink,
    PageHeaderComponent,
    PanelComponent,
    BadgeComponent,
    ButtonComponent,
    ProblemDetailsBannerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mock-checkout-page-container.component.html',
  styleUrl: './mock-checkout-page-container.component.css',
})
export class MockCheckoutPageContainerComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly paymentApi = inject(PaymentApiClient);

  protected readonly paymentId = signal<string>('');
  protected readonly planCode = signal<PaidPlanCode>(FALLBACK_PLAN);
  protected readonly amountLabel = signal<string>('$9.99 USD');
  protected readonly paymentStatus = signal<string>('PENDING');
  protected readonly submitting = signal<boolean>(false);
  protected readonly problem = signal<ProblemDetails | undefined>(undefined);

  protected readonly buttonsDisabled = computed<boolean>(
    () => this.submitting() || this.paymentId().length === 0,
  );

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const id = (params.get('payment_id') ?? '').trim();
    this.paymentId.set(id);
    this.applyQuerySummary(params.get('plan'), params.get('amount'), params.get('currency'));
    if (id.length === 0) {
      this.problem.set(
        localProblem(HTTP_CLIENT_ERROR, MISSING_PAYMENT_CODE, 'Falta payment_id en la URL.').problem,
      );
      return;
    }
    void this.refreshPaymentStatus(id);
  }

  protected async triggerOutcome(outcome: MockOutcomeType): Promise<void> {
    const id = this.paymentId();
    if (id.length === 0 || this.submitting()) {
      return;
    }
    this.submitting.set(true);
    this.problem.set(undefined);
    try {
      const request = outcome === 'FAILED' ? { outcome, failureReason: 'mock_declined' } : { outcome };
      await firstValueFrom(this.paymentApi.simulateMockOutcome(id, request));
      await this.router.navigateByUrl(`/dashboard?payment_id=${encodeURIComponent(id)}&outcome=${outcome}`);
    } catch (error) {
      this.problem.set(toProblemDetails(error));
    } finally {
      this.submitting.set(false);
    }
  }

  protected dismissProblem(): void {
    this.problem.set(undefined);
  }

  private applyQuerySummary(
    plan: string | null,
    rawAmount: string | null,
    currency: string | null,
  ): void {
    if (plan === 'PRO' || plan === 'ENTERPRISE') {
      this.planCode.set(plan);
    }
    const amount = Number(rawAmount);
    if (Number.isFinite(amount) && amount > 0) {
      this.amountLabel.set(formatMinorAmount(amount, currency || FALLBACK_CURRENCY));
    }
  }

  private async refreshPaymentStatus(paymentId: string): Promise<void> {
    try {
      const status = await firstValueFrom(this.paymentApi.getPayment(paymentId));
      this.applyBackendStatus(status);
    } catch (error) {
      this.problem.set(toProblemDetails(error));
    }
  }

  private applyBackendStatus(status: PaymentStatusResponse): void {
    this.planCode.set(status.planCode);
    this.amountLabel.set(formatMinorAmount(status.amountMinor, status.currency));
    this.paymentStatus.set(status.status);
  }
}

function toProblemDetails(error: unknown): ProblemDetails {
  if (isRfc9457ProblemError(error)) {
    return error.problem;
  }
  return localProblem(500, 'ERR_CHECKOUT_MOCK_500', String(error)).problem;
}
