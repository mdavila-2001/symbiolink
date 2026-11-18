import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type {
  AnalyticsDashboardDto,
  AnalyticsDateRangeQuery,
} from '../models/analytics-api.model';

/** Cliente HTTP sobre los reportes CQRS de ms-analytics (`/api/v1/analytics/profiles/:id/dashboard`). */
@Injectable({ providedIn: 'root' })
export class AnalyticsApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  getDashboard(
    profileId: string,
    query: AnalyticsDateRangeQuery = {},
  ): Observable<AnalyticsDashboardDto> {
    const params = this.buildParams(query);
    return this.http.get<AnalyticsDashboardDto>(
      `${this.baseUrl}/analytics/profiles/${encodeURIComponent(profileId)}/dashboard`,
      { params },
    );
  }

  private buildParams(query: AnalyticsDateRangeQuery): HttpParams {
    let params = new HttpParams();
    if (query.from) {
      params = params.set('from', query.from);
    }
    if (query.to) {
      params = params.set('to', query.to);
    }
    return params;
  }
}
