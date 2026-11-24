import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type {
  CreateTemplateCommand,
  PublishTemplateBodyDto,
  TemplateCatalogQuery,
  TemplateViewDto,
  UpdateTemplateCommand,
} from '../models/template-api.model';

/**
 * Cliente HTTP sobre los endpoints públicos y administrativos de ms-template.
 * Conecta con el API Gateway en `/api/v1/templates` y `/api/v1/admin/templates`.
 */
@Injectable({ providedIn: 'root' })
export class TemplateApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  listTemplates(query: TemplateCatalogQuery = {}): Observable<readonly TemplateViewDto[]> {
    const params = this.buildQueryParams(query);
    return this.http.get<readonly TemplateViewDto[]>(`${this.baseUrl}/templates`, { params });
  }

  listAdminTemplates(query: TemplateCatalogQuery = {}): Observable<readonly TemplateViewDto[]> {
    const params = this.buildQueryParams(query);
    return this.http.get<readonly TemplateViewDto[]>(`${this.baseUrl}/admin/templates`, { params });
  }

  getTemplateByCode(code: string): Observable<TemplateViewDto> {
    return this.http.get<TemplateViewDto>(
      `${this.baseUrl}/templates/${encodeURIComponent(code)}`,
    );
  }

  createTemplate(command: CreateTemplateCommand): Observable<TemplateViewDto> {
    return this.http.post<TemplateViewDto>(`${this.baseUrl}/admin/templates`, command);
  }

  updateTemplate(id: string, command: UpdateTemplateCommand): Observable<TemplateViewDto> {
    return this.http.patch<TemplateViewDto>(
      `${this.baseUrl}/admin/templates/${encodeURIComponent(id)}`,
      command,
    );
  }

  publishTemplate(id: string, isPremium?: boolean): Observable<TemplateViewDto> {
    const body: PublishTemplateBodyDto | undefined = isPremium !== undefined ? { isPremium } : undefined;
    return this.http.patch<TemplateViewDto>(
      `${this.baseUrl}/admin/templates/${encodeURIComponent(id)}/publish`,
      body,
    );
  }

  deactivateTemplate(id: string): Observable<TemplateViewDto> {
    return this.http.patch<TemplateViewDto>(
      `${this.baseUrl}/admin/templates/${encodeURIComponent(id)}/deactivate`,
      {},
    );
  }

  private buildQueryParams(query: TemplateCatalogQuery): HttpParams {
    let params = new HttpParams();
    if (query.category !== undefined && query.category !== 'ALL') {
      params = params.set('category', query.category);
    }
    if (query.isPremium !== undefined) {
      params = params.set('isPremium', String(query.isPremium));
    }
    return params;
  }
}
