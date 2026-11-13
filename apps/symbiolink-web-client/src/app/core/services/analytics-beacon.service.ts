import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { inject, Injectable, PLATFORM_ID } from '@angular/core';
import { catchError, EMPTY } from 'rxjs';
import { API_BASE_URL } from '../config/api-config.token';

export interface VisitBeaconPayload {
  readonly profileId: string;
  readonly username: string;
  readonly referrer?: string;
}

const JSON_CONTENT_TYPE = 'application/json';

/** Emisor de telemetría no bloqueante hacia ms-analytics (POST /api/v1/analytics/visits -> 202 Accepted). */
@Injectable({ providedIn: 'root' })
export class AnalyticsBeaconService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly http = inject(HttpClient);
  private readonly baseUrl = inject(API_BASE_URL);

  sendVisitBeacon(payload: VisitBeaconPayload): boolean {
    if (!isPlatformBrowser(this.platformId)) {
      return false;
    }
    const endpoint = `${this.baseUrl}/analytics/visits`;
    if (this.trySendNativeBeacon(endpoint, payload)) {
      return true;
    }
    this.http
      .post(endpoint, payload)
      .pipe(catchError(() => EMPTY))
      .subscribe();
    return true;
  }

  private trySendNativeBeacon(endpoint: string, payload: VisitBeaconPayload): boolean {
    if (typeof navigator === 'undefined' || typeof navigator.sendBeacon !== 'function') {
      return false;
    }
    const blob = new Blob([JSON.stringify(payload)], { type: JSON_CONTENT_TYPE });
    return navigator.sendBeacon(endpoint, blob);
  }
}
