import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from '../config/api-config.token';
import type { CreateTemplateCommand, TemplateViewDto } from '../models/template-api.model';
import { TemplateApiClient } from './template-api.client';

const API_BASE = '/api/v1';

const MOCK_TEMPLATE: TemplateViewDto = {
  id: 'tmpl-dark-01',
  studioAlias: 'dark',
  name: 'Dark Studio',
  description: 'Tema oscuro profesional',
  category: 'DARK',
  isPremium: false,
  active: true,
  version: 1,
  previewImageUrl: '/assets/templates/dark.svg',
  tokens: {
    global: {
      fontFamily: 'Inter',
      backgroundColor: '#0a0a0c',
      textColor: '#f4f4f5',
      accentColor: '#38bdf8',
    },
    card: {
      backgroundColor: '#18181b',
      textColor: '#f4f4f5',
      borderWidth: '1px',
      borderColor: '#27272a',
      borderRadius: '12px',
      shadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
    },
    button: {
      variant: 'SOLID',
      backgroundColor: '#2563eb',
      textColor: '#ffffff',
      borderColor: '#3b82f6',
      borderWidth: '1px',
      borderRadius: '8px',
      hoverBackgroundColor: '#1d4ed8',
      hoverTextColor: '#ffffff',
      hoverBorderColor: '#2563eb',
      hoverScale: 1.02,
    },
    avatar: {
      borderRadius: '9999px',
      borderWidth: '2px',
      borderColor: '#38bdf8',
    },
    animation: {
      enabled: false,
      type: 'NONE',
      durationMs: 0,
    },
    backgroundMedia: null,
    customCssVariables: {},
  },
};

describe('TemplateApiClient', () => {
  let client: TemplateApiClient;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: API_BASE },
        TemplateApiClient,
      ],
    });
    client = TestBed.inject(TemplateApiClient);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('Given no filters, When listTemplates runs, Then it issues GET /api/v1/templates', () => {
    let result: readonly TemplateViewDto[] | undefined;
    client.listTemplates().subscribe((data) => {
      result = data;
    });

    const req = httpMock.expectOne(`${API_BASE}/templates`);
    expect(req.request.method).toBe('GET');
    req.flush([MOCK_TEMPLATE]);

    expect(result).toHaveLength(1);
    expect(result?.[0].id).toBe('tmpl-dark-01');
  });

  it('Given category and isPremium filters, When listTemplates runs, Then query parameters are appended', () => {
    client.listTemplates({ category: 'DARK', isPremium: true }).subscribe();

    const req = httpMock.expectOne(`${API_BASE}/templates?category=DARK&isPremium=true`);
    expect(req.request.method).toBe('GET');
    req.flush([MOCK_TEMPLATE]);
  });

  it('Given a template code, When getTemplateByCode runs, Then it issues GET /api/v1/templates/:code', () => {
    let result: TemplateViewDto | undefined;
    client.getTemplateByCode('dark').subscribe((data) => {
      result = data;
    });

    const req = httpMock.expectOne(`${API_BASE}/templates/dark`);
    expect(req.request.method).toBe('GET');
    req.flush(MOCK_TEMPLATE);

    expect(result?.id).toBe('tmpl-dark-01');
  });

  it('Given a command, When createTemplate runs, Then it issues POST /api/v1/admin/templates', () => {
    const command: CreateTemplateCommand = {
      id: 'tmpl-cyber-01',
      name: 'Cyber Theme',
      category: 'CREATOR',
      isPremium: true,
    };
    let result: TemplateViewDto | undefined;
    client.createTemplate(command).subscribe((data) => {
      result = data;
    });

    const req = httpMock.expectOne(`${API_BASE}/admin/templates`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(command);
    req.flush({ ...MOCK_TEMPLATE, id: 'tmpl-cyber-01', name: 'Cyber Theme' });

    expect(result?.id).toBe('tmpl-cyber-01');
  });

  it('Given template ID and isPremium flag, When publishTemplate runs, Then it issues PATCH /api/v1/admin/templates/:id/publish', () => {
    let result: TemplateViewDto | undefined;
    client.publishTemplate('tmpl-dark-01', true).subscribe((data) => {
      result = data;
    });

    const req = httpMock.expectOne(`${API_BASE}/admin/templates/tmpl-dark-01/publish`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ isPremium: true });
    req.flush({ ...MOCK_TEMPLATE, isPremium: true });

    expect(result?.isPremium).toBe(true);
  });

  it('Given template ID, When deactivateTemplate runs, Then it issues PATCH /api/v1/admin/templates/:id/deactivate', () => {
    let result: TemplateViewDto | undefined;
    client.deactivateTemplate('tmpl-dark-01').subscribe((data) => {
      result = data;
    });

    const req = httpMock.expectOne(`${API_BASE}/admin/templates/tmpl-dark-01/deactivate`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({});
    req.flush({ ...MOCK_TEMPLATE, active: false });

    expect(result?.active).toBe(false);
  });
});
