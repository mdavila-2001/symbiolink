import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';

export type MediaAssetCategory = 'avatar' | 'banner' | 'block_image';

export interface MediaUploadResultDto {
  readonly assetId: string;
  readonly profileId: string;
  readonly path: string;
  /** Descarga firmada: vence en `urlExpiresInSeconds`, no debe guardarse en el perfil. */
  readonly url: string;
  readonly urlExpiresInSeconds: number;
  /** Dirección estable y sin vencimiento (`/api/v1/media/files/...`): es la que se guarda. */
  readonly publicUrl: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly deduplicated: boolean;
}

/** Cliente HTTP multipart sobre ms-media (`POST /api/v1/media/upload`). */
@Injectable({ providedIn: 'root' })
export class MediaApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  uploadImage(
    profileId: string,
    file: File,
    category: MediaAssetCategory = 'avatar',
  ): Observable<MediaUploadResultDto> {
    const form = new FormData();
    form.append('file', file, file.name);
    form.append('category', category);
    form.append('profileId', profileId);
    return this.http.post<MediaUploadResultDto>(`${this.baseUrl}/media/upload`, form);
  }
}
