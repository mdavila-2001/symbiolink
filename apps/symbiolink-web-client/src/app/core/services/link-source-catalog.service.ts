import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import {
  DEFAULT_CATALOG_LINK_SOURCES,
  type LinkSourceCategory,
  type LinkSourceDto,
} from '../models/profile-api.model';
import { LinkSourceApiClient } from './link-source-api.client';

/** Caché reactiva del catálogo de fuentes en BD con sincronización segura desde `ms-profile`. */
@Injectable({ providedIn: 'root' })
export class LinkSourceCatalogService {
  private readonly http = inject(HttpClient, { optional: true });
  private readonly api = this.http ? inject(LinkSourceApiClient) : null;
  readonly sources = signal<readonly LinkSourceDto[]>(DEFAULT_CATALOG_LINK_SOURCES);
  readonly loading = signal<boolean>(false);
  private loadedOnce = false;

  async ensureLoaded(): Promise<void> {
    if (this.loadedOnce) {
      return;
    }
    await this.search('', 'ALL');
  }

  async search(query?: string, category?: LinkSourceCategory | 'ALL'): Promise<void> {
    if (!this.api) {
      return;
    }
    this.loading.set(true);
    try {
      const results = await firstValueFrom(this.api.searchLinkSources(query, category));
      if (results.length > 0 || (query?.trim() ?? '').length > 0 || (category && category !== 'ALL')) {
        if ((query?.trim() ?? '').length === 0 && (!category || category === 'ALL')) {
          this.loadedOnce = true;
        }
        this.sources.set(results);
      }
    } catch {
      // Mantiene las fuentes locales disponibles ante caídas transitorias.
    } finally {
      this.loading.set(false);
    }
  }
}
