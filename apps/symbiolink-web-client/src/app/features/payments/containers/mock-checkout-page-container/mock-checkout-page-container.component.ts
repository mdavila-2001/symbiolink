import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
  detectSimulatedCardBrand,
  formatCardNumberDisplay,
  formatMinorAmount,
  normalizeCardDigits,
  SIMULATED_TEST_CARDS,
  type CardBrand,
  type MockOutcomeType,
  type MockPaymentOutcomeRequest,
  type PaidPlanCode,
  type PaymentStatusResponse,
  type SimulatedTestCardPreset,
} from '../../../../core/models/payment-api.model';
import {
  isRfc9457ProblemError,
  localProblem,
  normalizeProblem,
} from '../../../../core/models/problem-details.model';
import { type ProblemDetails } from '../../../../core/models/view-state.model';
import { PaymentApiClient } from '../../../../core/services/payment-api.client';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';
import { ButtonComponent } from '../../../../shared/components/atoms/button/button.component';
import { PageHeaderComponent } from '../../../../shared/components/molecules/page-header/page-header.component';
import { PanelComponent } from '../../../../shared/components/molecules/panel/panel.component';
import { ProblemDetailsBannerComponent } from '../../../../shared/components/view-states';
import { MockTestCardsComponent } from '../../components/mock-test-cards/mock-test-cards.component';
import { paymentStatusLabel } from '../../../../core/models/status-labels';

const FALLBACK_PLAN: PaidPlanCode = 'PRO';
const FALLBACK_CURRENCY = 'USD';
const HTTP_CLIENT_ERROR = 400;
const MISSING_PAYMENT_CODE = 'ERR_PAYMENT_ID_MISSING_400';
const TERMINAL_STATUSES = new Set(['SUCCEEDED', 'FAILED', 'CANCELED', 'REFUNDED']);
const EXPIRY_PATTERN = /^(0[1-9]|1[0-2])\/(2[5-9]|[3-9][0-9])$/;
const CVV_PATTERN = /^[0-9]{3,4}$/;
const CARD_DIGITS_MIN = 13;
const CARD_DIGITS_MAX = 19;

/** Simulador interactivo de checkout mock con tarjeta ficticia y bloqueo global ante fallos. */
@Component({
  selector: 'app-mock-checkout-page-container',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    PageHeaderComponent,
    PanelComponent,
    BadgeComponent,
    ButtonComponent,
    ProblemDetailsBannerComponent,
    MockTestCardsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './mock-checkout-page-container.component.html',
  styleUrl: './mock-checkout-page-container.component.css',
})
export class MockCheckoutPageContainerComponent implements OnInit {
  protected readonly paymentStatusLabel = paymentStatusLabel;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly paymentApi = inject(PaymentApiClient);
  private readonly fb = inject(FormBuilder);

  protected readonly testCards = SIMULATED_TEST_CARDS;
  protected readonly paymentId = signal<string>('');
  protected readonly planCode = signal<PaidPlanCode>(FALLBACK_PLAN);
  protected readonly amountLabel = signal<string>('$9.99 USD');
  protected readonly paymentStatus = signal<string>('PENDING');
  protected readonly submitting = signal<boolean>(false);
  protected readonly formValidationError = signal<string | null>(null);
  protected readonly detectedBrand = signal<CardBrand>('SIMULATED');
  protected readonly problem = signal<ProblemDetails | undefined>(undefined);

  protected readonly cardForm = this.fb.nonNullable.group({
    cardHolderName: ['', [Validators.maxLength(120)]],
    cardNumber: [''],
    expiry: ['', [Validators.pattern(EXPIRY_PATTERN)]],
    cvv: ['', [Validators.pattern(CVV_PATTERN)]],
  });

  protected readonly isTerminalStatus = computed<boolean>(() =>
    TERMINAL_STATUSES.has(this.paymentStatus()),
  );

  protected readonly buttonsDisabled = computed<boolean>(
    () => this.submitting() || this.paymentId().length === 0 || this.isTerminalStatus(),
  );

  protected readonly planLabel = computed<string>(() =>
    this.planCode() === 'ULTRA' ? 'Plan Ultra' : 'Plan Pro',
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

  protected applyTestCardPreset(preset: SimulatedTestCardPreset): void {
    this.formValidationError.set(null);
    this.problem.set(undefined);
    this.cardForm.setValue({
      cardHolderName: preset.holderName,
      cardNumber: preset.formattedNumber,
      expiry: preset.expiry,
      cvv: preset.cvv,
    });
    this.detectedBrand.set(preset.brand);
  }

  protected clearCardForm(): void {
    this.cardForm.reset({ cardHolderName: '', cardNumber: '', expiry: '', cvv: '' });
    this.detectedBrand.set('SIMULATED');
    this.formValidationError.set(null);
  }

  protected onCardNumberInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const formatted = formatCardNumberDisplay(input.value);
    this.cardForm.controls.cardNumber.setValue(formatted, { emitEvent: false });
    this.detectedBrand.set(detectSimulatedCardBrand(formatted));
  }

  protected onExpiryInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replaceAll(/\D/g, '').slice(0, 4);
    const formatted = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    this.cardForm.controls.expiry.setValue(formatted, { emitEvent: false });
  }

  protected async triggerOutcome(outcome: MockOutcomeType): Promise<void> {
    const id = this.paymentId();
    if (id.length === 0 || this.submitting() || this.isTerminalStatus()) {
      return;
    }
    const request = this.buildRequestPayload(outcome);
    if (request === null) {
      return;
    }
    this.submitting.set(true);
    this.problem.set(undefined);
    this.formValidationError.set(null);
    try {
      const response = await firstValueFrom(this.paymentApi.simulateMockOutcome(id, request));
      this.paymentStatus.set(response.status);
      await this.router.navigateByUrl(
        `/dashboard?payment_id=${encodeURIComponent(id)}&outcome=${response.status}`,
      );
    } catch (error) {
      this.problem.set(toProblemDetails(error));
    } finally {
      this.submitting.set(false);
    }
  }

  protected dismissProblem(): void {
    this.problem.set(undefined);
  }

  private buildRequestPayload(outcome: MockOutcomeType): MockPaymentOutcomeRequest | null {
    if (outcome === 'CANCELED') {
      return { outcome };
    }
    const raw = this.cardForm.getRawValue();
    const hasAnyCardInput =
      raw.cardHolderName.trim().length > 0 ||
      raw.cardNumber.trim().length > 0 ||
      raw.expiry.trim().length > 0 ||
      raw.cvv.trim().length > 0;
    if (!hasAnyCardInput) {
      return outcome === 'FAILED' ? { outcome, failureReason: 'mock_declined' } : { outcome };
    }
    const validationError = this.validateCardInputs(raw);
    if (validationError !== null) {
      this.formValidationError.set(validationError);
      return null;
    }
    const [expiryMonth, expiryYear] = raw.expiry.trim().split('/');
    return {
      outcome,
      ...(outcome === 'FAILED' ? { failureReason: 'mock_declined' } : {}),
      cardHolderName: raw.cardHolderName.trim(),
      cardNumber: normalizeCardDigits(raw.cardNumber),
      expiryMonth,
      expiryYear,
      cvv: raw.cvv.trim(),
    };
  }

  private validateCardInputs(raw: {
    cardHolderName: string;
    cardNumber: string;
    expiry: string;
    cvv: string;
  }): string | null {
    if (raw.cardHolderName.trim().length === 0) {
      return 'Ingresa el nombre ficticio del titular de la tarjeta simulada.';
    }
    const digits = normalizeCardDigits(raw.cardNumber);
    if (digits.length < CARD_DIGITS_MIN || digits.length > CARD_DIGITS_MAX) {
      return 'El número de tarjeta simulada debe tener entre 13 y 19 dígitos.';
    }
    if (!EXPIRY_PATTERN.test(raw.expiry.trim())) {
      return 'Ingresa una expiración ficticia válida con formato MM/AA (p. ej. 12/28).';
    }
    if (!CVV_PATTERN.test(raw.cvv.trim())) {
      return 'El CVV ficticio debe tener 3 o 4 dígitos.';
    }
    return null;
  }

  private applyQuerySummary(
    plan: string | null,
    rawAmount: string | null,
    currency: string | null,
  ): void {
    if (plan === 'PRO' || plan === 'ULTRA') {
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
  if (error instanceof HttpErrorResponse) {
    return normalizeProblem(error).problem;
  }
  return localProblem(500, 'ERR_CHECKOUT_MOCK_500', String(error)).problem;
}
