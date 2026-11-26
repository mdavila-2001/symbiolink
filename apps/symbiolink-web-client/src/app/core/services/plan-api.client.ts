import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type {
  AccountPlanDto,
  AccountPlanSummaryDto,
  PlanCatalogItemDto,
  PlanEntitlementsDto,
} from '../models/plan.model';
import type { PlanCode } from '../models/view-state.model';

export interface UpdatePlanLimitsRequest {
  readonly maxProfiles: number;
  readonly maxActiveLinks: number;
  readonly maxCustomTemplates?: number;
}

export interface UpdatedPlanLimitsDto {
  readonly tier: PlanCode;
  readonly name: string;
  readonly maxProfiles: number;
  readonly maxActiveLinks: number;
  readonly maxCustomTemplates?: number;
  readonly updatedAccounts: number;
  readonly outboxEventsQueued: number;
}

interface RawPlanCatalogItemDto {
  readonly code?: PlanCode;
  readonly tier?: PlanCode;
  readonly name: string;
  readonly price?: number;
  readonly priceMonthlyUsd?: number;
  readonly currency: string;
  readonly entitlements: PlanEntitlementsDto;
}

type PlanCatalogResponseDto =
  | readonly RawPlanCatalogItemDto[]
  | { readonly items: readonly RawPlanCatalogItemDto[] };

function toPlanCatalogItems(raw: PlanCatalogResponseDto): readonly PlanCatalogItemDto[] {
  const list = 'items' in raw ? raw.items : raw;
  return list.map((item) => ({
    code: item.code ?? item.tier ?? 'BASICO',
    name: item.name,
    price: item.price ?? item.priceMonthlyUsd ?? 0,
    currency: item.currency,
    entitlements: item.entitlements,
  }));
}

/** Capa fina sobre ms-plan. El cuerpo del downgrade se ignora en el servidor: el destino lo fija el endpoint. El upgrade ya no existe aquí: PRO se obtiene por el checkout (ADR-016). */
@Injectable({ providedIn: 'root' })
export class PlanApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  listPlanCatalog(): Observable<readonly PlanCatalogItemDto[]> {
    return this.http
      .get<PlanCatalogResponseDto>(`${this.baseUrl}/plans`)
      .pipe(map(toPlanCatalogItems));
  }

  getMyPlan(): Observable<AccountPlanDto> {
    return this.http.get<AccountPlanDto>(`${this.baseUrl}/plans/me`);
  }

  downgrade(): Observable<AccountPlanDto> {
    return this.http.post<AccountPlanDto>(`${this.baseUrl}/plans/downgrade`, null);
  }

  cancel(): Observable<AccountPlanDto> {
    return this.http.post<AccountPlanDto>(`${this.baseUrl}/plans/cancel`, null);
  }

  updateTierLimits(
    tier: PlanCode,
    request: UpdatePlanLimitsRequest,
  ): Observable<UpdatedPlanLimitsDto> {
    return this.http.patch<UpdatedPlanLimitsDto>(
      `${this.baseUrl}/admin/plans/${encodeURIComponent(tier)}/limits`,
      request,
    );
  }

  listAccountPlans(accountIds: readonly string[]): Observable<readonly AccountPlanSummaryDto[]> {
    const params = new HttpParams().set('ids', accountIds.join(','));
    return this.http
      .get<{ readonly items: readonly AccountPlanSummaryDto[] }>(
        `${this.baseUrl}/admin/plans/accounts`,
        { params },
      )
      .pipe(map((response) => response.items));
  }

  assignAccountPlan(accountId: string, tier: PlanCode): Observable<AccountPlanDto> {
    return this.http.patch<AccountPlanDto>(
      `${this.baseUrl}/admin/plans/accounts/${encodeURIComponent(accountId)}`,
      { tier },
    );
  }
}
