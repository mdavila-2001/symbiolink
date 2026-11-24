import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type {
  CreateLinkSourceRequest,
  LinkSourceCategory,
  LinkSourceDto,
  UpdateLinkSourceRequest,
} from '../models/profile-api.model';

/** Cliente HTTP del catálogo persistente de fuentes y su gestión administrativa. */
@Injectable({ providedIn: 'root' })
export class LinkSourceApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  searchLinkSources(
    query?: string,
    category?: LinkSourceCategory | 'ALL',
  ): Observable<readonly LinkSourceDto[]> {
    let params = new HttpParams();
    const trimmed = query?.trim() ?? '';
    if (trimmed.length > 0) {
      params = params.set('q', trimmed);
    }
    if (category && category !== 'ALL') {
      params = params.set('category', category);
    }
    return this.http.get<readonly LinkSourceDto[]>(`${this.baseUrl}/link-sources`, { params });
  }

  listAdminLinkSources(): Observable<readonly LinkSourceDto[]> {
    return this.http.get<readonly LinkSourceDto[]>(`${this.baseUrl}/admin/link-sources`);
  }

  createLinkSource(request: CreateLinkSourceRequest): Observable<LinkSourceDto> {
    return this.http.post<LinkSourceDto>(`${this.baseUrl}/admin/link-sources`, request);
  }

  updateLinkSource(sourceId: string, request: UpdateLinkSourceRequest): Observable<LinkSourceDto> {
    return this.http.patch<LinkSourceDto>(
      `${this.baseUrl}/admin/link-sources/${encodeURIComponent(sourceId)}`,
      request,
    );
  }
}
