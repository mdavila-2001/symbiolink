import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type {
  CustomTemplateDto,
  SaveCustomTemplateRequest,
} from '../models/custom-template-api.model';

/** Cliente HTTP sobre los diseños personalizados del creador (`/api/v1/profiles/custom-templates`). */
@Injectable({ providedIn: 'root' })
export class CustomTemplateApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  listOwned(): Observable<readonly CustomTemplateDto[]> {
    return this.http.get<readonly CustomTemplateDto[]>(`${this.baseUrl}/profiles/custom-templates`);
  }

  create(request: SaveCustomTemplateRequest): Observable<CustomTemplateDto> {
    return this.http.post<CustomTemplateDto>(`${this.baseUrl}/profiles/custom-templates`, request);
  }

  update(customTemplateId: string, request: SaveCustomTemplateRequest): Observable<CustomTemplateDto> {
    return this.http.patch<CustomTemplateDto>(
      `${this.baseUrl}/profiles/custom-templates/${encodeURIComponent(customTemplateId)}`,
      request,
    );
  }

  delete(customTemplateId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.baseUrl}/profiles/custom-templates/${encodeURIComponent(customTemplateId)}`,
    );
  }
}
