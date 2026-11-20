import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type {
  ContentBlockDto,
  CreateBlockApiRequest,
  UpdateBlockApiRequest,
} from '../models/blocks-api.model';

/** Cliente HTTP sobre `/api/v1/profiles/:profileId/blocks` en ms-profile. */
@Injectable({ providedIn: 'root' })
export class BlocksApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  listBlocks(profileId: string): Observable<readonly ContentBlockDto[]> {
    return this.http.get<readonly ContentBlockDto[]>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/blocks`,
    );
  }

  createBlock(profileId: string, request: CreateBlockApiRequest): Observable<ContentBlockDto> {
    return this.http.post<ContentBlockDto>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/blocks`,
      request,
    );
  }

  updateBlock(
    profileId: string,
    blockId: string,
    request: UpdateBlockApiRequest,
  ): Observable<ContentBlockDto> {
    return this.http.patch<ContentBlockDto>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/blocks/${encodeURIComponent(blockId)}`,
      request,
    );
  }

  deleteBlock(profileId: string, blockId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/blocks/${encodeURIComponent(blockId)}`,
    );
  }

  reorderBlocks(profileId: string, blockIds: readonly string[]): Observable<readonly ContentBlockDto[]> {
    return this.http.put<readonly ContentBlockDto[]>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/blocks/reorder`,
      { blockIds },
    );
  }
}
