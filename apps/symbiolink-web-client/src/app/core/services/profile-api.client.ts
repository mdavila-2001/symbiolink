import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type {
  ClaimUsernameRequest,
  CreateProfileRequest,
  ProfileDto,
  PublicProfileApiResponse,
  SocialLinkDto,
  SocialLinksResponseDto,
  UpdateAvatarRequest,
  UpdateProfileDetailsRequest,
} from '../models/profile-api.model';

/** Cliente HTTP sobre los endpoints públicos y autenticados de perfiles en ms-profile. */
@Injectable({ providedIn: 'root' })
export class ProfileApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  listProfiles(): Observable<readonly ProfileDto[]> {
    return this.http.get<readonly ProfileDto[]>(`${this.baseUrl}/profiles`);
  }

  getPublicProfile(username: string): Observable<PublicProfileApiResponse> {
    return this.http.get<PublicProfileApiResponse>(
      `${this.baseUrl}/public/profiles/${encodeURIComponent(username)}`,
    );
  }

  createProfile(request: CreateProfileRequest): Observable<ProfileDto> {
    return this.http.post<ProfileDto>(`${this.baseUrl}/profiles`, request);
  }

  claimUsername(profileId: string, request: ClaimUsernameRequest): Observable<ProfileDto> {
    return this.http.post<ProfileDto>(`${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/claim-username`, request);
  }

  updateDetails(profileId: string, request: UpdateProfileDetailsRequest): Observable<ProfileDto> {
    return this.http.patch<ProfileDto>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/details`,
      request,
    );
  }

  updateAvatar(profileId: string, request: UpdateAvatarRequest): Observable<ProfileDto> {
    return this.http.patch<ProfileDto>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/avatar`,
      request,
    );
  }

  getSocialLinks(profileId: string): Observable<SocialLinksResponseDto> {
    return this.http.get<SocialLinksResponseDto>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/social-links`,
    );
  }

  replaceSocialLinks(
    profileId: string,
    socialLinks: readonly SocialLinkDto[],
  ): Observable<SocialLinksResponseDto> {
    return this.http.put<SocialLinksResponseDto>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/social-links`,
      { socialLinks },
    );
  }

  selectTemplate(profileId: string, themeId: string): Observable<ProfileDto> {
    return this.http.patch<ProfileDto>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/template`,
      { themeId },
    );
  }

  assignCustomTemplate(profileId: string, customTemplateId: string | null): Observable<ProfileDto> {
    return this.http.patch<ProfileDto>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/custom-template`,
      { customTemplateId },
    );
  }

  updateBranding(profileId: string, hideBranding: boolean): Observable<ProfileDto> {
    return this.http.patch<ProfileDto>(
      `${this.baseUrl}/profiles/${encodeURIComponent(profileId)}/branding`,
      { hideBranding },
    );
  }
}
