import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type { AccountPlanDto } from '../models/plan.model';

/** Capa fina sobre ms-plan. El cuerpo de upgrade/downgrade se ignora en el servidor: el destino lo fija el endpoint. */
@Injectable({ providedIn: 'root' })
export class PlanApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  getMyPlan(): Observable<AccountPlanDto> {
    return this.http.get<AccountPlanDto>(`${this.baseUrl}/plans/me`);
  }

  upgrade(): Observable<AccountPlanDto> {
    return this.http.post<AccountPlanDto>(`${this.baseUrl}/plans/upgrade`, null);
  }

  downgrade(): Observable<AccountPlanDto> {
    return this.http.post<AccountPlanDto>(`${this.baseUrl}/plans/downgrade`, null);
  }
}
