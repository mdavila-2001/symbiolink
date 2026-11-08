import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type { ClaimUsernameRequest, CreateProfileRequest, ProfileDto } from '../models/profile-api.model';

/** Capa fina sobre ms-profile. Hoy solo existen alta de perfil y reclamo de `@username` (sin GET). */
@Injectable({ providedIn: 'root' })
export class ProfileApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  createProfile(request: CreateProfileRequest): Observable<ProfileDto> {
    return this.http.post<ProfileDto>(`${this.baseUrl}/profiles`, request);
  }

  claimUsername(profileId: string, request: ClaimUsernameRequest): Observable<ProfileDto> {
    return this.http.post<ProfileDto>(`${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/claim-username`, request);
  }
}
