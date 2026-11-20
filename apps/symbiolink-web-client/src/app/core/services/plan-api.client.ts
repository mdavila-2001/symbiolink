import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type { AccountPlanDto, PlanCatalogItemDto } from '../models/plan.model';
import type { PlanCode } from '../models/view-state.model';

export interface UpdatePlanLimitsRequest {
  readonly maxProfiles: number;
  readonly maxActiveLinks: number;
}

export interface UpdatedPlanLimitsDto {
  readonly tier: PlanCode;
  readonly name: string;
  readonly maxProfiles: number;
  readonly maxActiveLinks: number;
  readonly updatedAccounts: number;
  readonly outboxEventsQueued: number;
}

/** Capa fina sobre ms-plan. El cuerpo del downgrade se ignora en el servidor: el destino lo fija el endpoint. El upgrade ya no existe aquí: PRO se obtiene por el checkout (ADR-016). */
@Injectable({ providedIn: 'root' })
export class PlanApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  listPlanCatalog(): Observable<readonly PlanCatalogItemDto[]> {
    return this.http.get<readonly PlanCatalogItemDto[]>(`${this.baseUrl}/plans`);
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

  assignAccountPlan(accountId: string, tier: PlanCode): Observable<AccountPlanDto> {
    return this.http.patch<AccountPlanDto>(
      `${this.baseUrl}/admin/plans/accounts/${encodeURIComponent(accountId)}`,
      { tier },
    );
  }
}
