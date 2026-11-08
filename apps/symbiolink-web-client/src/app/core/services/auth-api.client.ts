import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';
import type { AuthTokenPair, RegisteredAccountDto } from '../models/auth-session.model';
import type { LoginCredentialsCommand } from '../models/bio-link.model';

/** Capa fina sobre los endpoints de ms-identity; sin lógica ni estado. */
@Injectable({ providedIn: 'root' })
export class AuthApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  register(credentials: LoginCredentialsCommand): Observable<RegisteredAccountDto> {
    return this.http.post<RegisteredAccountDto>(`${this.baseUrl}/auth/register`, credentials);
  }

  login(credentials: LoginCredentialsCommand): Observable<AuthTokenPair> {
    return this.http.post<AuthTokenPair>(`${this.baseUrl}/auth/login`, credentials);
  }

  refresh(refreshToken: string): Observable<AuthTokenPair> {
    return this.http.post<AuthTokenPair>(`${this.baseUrl}/auth/refresh`, { refreshToken });
  }

  logout(): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/auth/logout`, null);
  }
}
