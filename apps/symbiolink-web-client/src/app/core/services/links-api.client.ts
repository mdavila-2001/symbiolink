import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type {
  CreateLinkApiRequest,
  LinkApiResponse,
  ReorderLinksApiRequest,
  ScheduleLinkApiRequest,
  UpdateLinkApiRequest,
} from '../models/links-api.model';

/** Cliente HTTP sobre los endpoints de enlaces en ms-profile (US-07a / US-09b). */
@Injectable({ providedIn: 'root' })
export class LinksApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  listLinks(profileId: string): Observable<readonly LinkApiResponse[]> {
    return this.http.get<readonly LinkApiResponse[]>(this.linksBase(profileId));
  }

  createLink(profileId: string, request: CreateLinkApiRequest): Observable<LinkApiResponse> {
    return this.http.post<LinkApiResponse>(this.linksBase(profileId), request);
  }

  updateLink(
    profileId: string,
    linkId: string,
    request: UpdateLinkApiRequest,
  ): Observable<LinkApiResponse> {
    return this.http.patch<LinkApiResponse>(this.singleLinkUrl(profileId, linkId), request);
  }

  activateLink(profileId: string, linkId: string): Observable<void> {
    return this.http.post<void>(`${this.singleLinkUrl(profileId, linkId)}/activate`, {});
  }

  deactivateLink(profileId: string, linkId: string): Observable<void> {
    return this.http.post<void>(`${this.singleLinkUrl(profileId, linkId)}/deactivate`, {});
  }

  reorderLinks(profileId: string, request: ReorderLinksApiRequest): Observable<void> {
    return this.http.put<void>(`${this.linksBase(profileId)}/reorder`, request);
  }

  deleteLink(profileId: string, linkId: string): Observable<void> {
    return this.http.delete<void>(this.singleLinkUrl(profileId, linkId));
  }

  scheduleLink(
    profileId: string,
    linkId: string,
    request: ScheduleLinkApiRequest,
  ): Observable<LinkApiResponse> {
    return this.http.patch<LinkApiResponse>(
      `${this.singleLinkUrl(profileId, linkId)}/schedule`,
      request,
    );
  }

  private linksBase(profileId: string): string {
    return `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/links`;
  }

  private singleLinkUrl(profileId: string, linkId: string): string {
    return `${this.linksBase(profileId)}/${encodeURIComponent(linkId)}`;
  }
}
