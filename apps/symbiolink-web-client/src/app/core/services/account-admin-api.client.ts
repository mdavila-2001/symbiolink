import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type {
  AccountModerationDto,
  AdminAccountsPageDto,
  AdminAccountsQuery,
} from '../models/account-admin-api.model';

const ADMIN_USERS_PATH = '/admin/users';

/**
 * Cliente HTTP administrativo sobre `ms-identity` a través del API Gateway (`/api/v1/admin/users`).
 * El interceptor JWT y el normalizador RFC 9457 se aplican de forma transversal.
 */
@Injectable({ providedIn: 'root' })
export class AccountAdminApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  listAccounts(query: AdminAccountsQuery = {}): Observable<AdminAccountsPageDto> {
    const params = this.buildQueryParams(query);
    return this.http.get<AdminAccountsPageDto>(`${this.baseUrl}${ADMIN_USERS_PATH}`, { params });
  }

  suspendAccount(id: string): Observable<AccountModerationDto> {
    return this.http.patch<AccountModerationDto>(
      `${this.baseUrl}${ADMIN_USERS_PATH}/${encodeURIComponent(id)}/suspend`,
      {},
    );
  }

  reactivateAccount(id: string): Observable<AccountModerationDto> {
    return this.http.patch<AccountModerationDto>(
      `${this.baseUrl}${ADMIN_USERS_PATH}/${encodeURIComponent(id)}/reactivate`,
      {},
    );
  }

  private buildQueryParams(query: AdminAccountsQuery): HttpParams {
    let params = new HttpParams();
    if (query.page !== undefined) {
      params = params.set('page', String(query.page));
    }
    if (query.size !== undefined) {
      params = params.set('size', String(query.size));
    }
    const trimmedQuery = query.q?.trim();
    if (trimmedQuery) {
      params = params.set('q', trimmedQuery);
    }
    if (query.status) {
      params = params.set('status', query.status);
    }
    return params;
  }
}
