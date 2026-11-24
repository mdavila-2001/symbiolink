import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../config/api-config.token';
import type { TemplateViewDto } from '../models/template-api.model';
import { ThemeEngineService } from './theme-engine.service';

const BASE_URL = '/api/v1';

function dtoWith(overrides: Partial<TemplateViewDto>): TemplateViewDto {
  return {
    id: 'neon-cyber',
    studioAlias: 'Neon Cyber',
    name: 'Neon Cyber',
    description: 'Tema personalizado',
    category: 'CREATOR',
    isPremium: false,
    active: true,
    version: 2,
    previewImageUrl: 'https://assets.symbiolink.io/neon.webp',
    tokens: {
      global: {
        fontFamily: 'Inter, sans-serif',
        backgroundColor: '#0F172A',
        textColor: '#F8FAFC',
        accentColor: '#38BDF8',
      },
      card: {
        backgroundColor: '#1E293B',
        textColor: '#F8FAFC',
        borderWidth: '1px',
        borderColor: '#334155',
        borderRadius: '12px',
        shadow: 'none',
      },
      button: {
        variant: 'SOLID',
        backgroundColor: '#38BDF8',
        textColor: '#0F172A',
        borderColor: '#38BDF8',
        borderWidth: '1px',
        borderRadius: '8px',
        hoverBackgroundColor: '#0EA5E9',
        hoverTextColor: '#0F172A',
        hoverBorderColor: '#0EA5E9',
        hoverScale: 1.02,
      },
      avatar: { borderRadius: '9999px', borderWidth: '2px', borderColor: '#38BDF8' },
      animation: { enabled: false, type: 'NONE', durationMs: 0 },
      backgroundMedia: null,
      customCssVariables: {},
    },
    ...overrides,
  };
}

describe('ThemeEngineService', () => {
  let service: ThemeEngineService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: BASE_URL },
      ],
    });
    service = TestBed.inject(ThemeEngineService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpMock.verify());

  it('Given ms-template catalog returns a new template, When syncCatalog runs, Then catalog merges it alongside minimal fallback', async () => {
    const done = service.syncCatalog();
    const req = httpMock.expectOne(`${BASE_URL}/templates`);
    req.flush([dtoWith({})]);
    await done;

    expect(service.remoteCatalogSynced()).toBe(true);
    expect(service.hasTemplate('minimal')).toBe(true);
    expect(service.hasTemplate('neon-cyber')).toBe(true);
    expect(service.findById('neon-cyber').tokens.global.backgroundColor).toBe('#0F172A');
  });

  it('Given a malicious fontFamily CSS token, When mapped to CSS vars, Then fallback safe value replaces injected syntax', () => {
    const base = service.findById('minimal').tokens;
    const vars = service.toCssVariablesMap({
      ...base,
      global: { ...base.global, fontFamily: 'Inter; background: url(javascript:alert(1))' },
    });

    expect(vars['--theme-font']).toBe('Inter, sans-serif');
  });

  it('Given an unreachable catalog API, When syncCatalog runs, Then foundational templates remain intact', async () => {
    const done = service.syncCatalog();
    httpMock
      .expectOne(`${BASE_URL}/templates`)
      .flush({ detail: 'down' }, { status: 503, statusText: 'Service Unavailable' });
    await done;

    expect(service.hasTemplate('minimal')).toBe(true);
    expect(service.hasTemplate('obsidian-neon')).toBe(true);
    expect(service.catalog()).toHaveLength(8);
  });
});
