import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting, type TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jwtAuthInterceptor } from '../interceptors/jwt-auth.interceptor';
import { rfc9457ErrorInterceptor } from '../interceptors/rfc9457-error.interceptor';
import type { CustomTemplateDto } from '../models/custom-template-api.model';
import { statusOf } from '../testing/http-fixtures';
import { fakeTokenPair } from '../testing/jwt-fixtures';
import { AuthStateService } from './auth-state.service';
import { ThemeEngineService } from './theme-engine.service';
import { WorkspaceFacadeService } from './workspace-facade.service';

const NOW = Date.UTC(2026, 10, 21, 12, 0, 0);
const CUSTOM_TEMPLATES_URL = '/api/v1/profiles/custom-templates';

function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([jwtAuthInterceptor, rfc9457ErrorInterceptor])),
      provideHttpClientTesting(),
    ],
  });
  const facade = TestBed.inject(WorkspaceFacadeService);
  const tokens = TestBed.inject(ThemeEngineService).findById('minimal').tokens;
  return {
    facade,
    tokens,
    auth: TestBed.inject(AuthStateService),
    controller: TestBed.inject(HttpTestingController),
  };
}

function next(controller: HttpTestingController, url: string): Promise<TestRequest> {
  return vi.waitFor(() => controller.expectOne(url));
}

function savedDto(id: string, tokens: CustomTemplateDto['tokens']): CustomTemplateDto {
  return {
    id,
    accountId: 'acc-1',
    name: 'Mi estilo',
    baseTemplateId: 'minimal',
    tokens,
    active: true,
    createdAt: '2026-11-21T12:00:00Z',
    updatedAt: '2026-11-21T12:00:00Z',
  };
}

describe('WorkspaceFacadeService · custom templates', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ toFake: ['setTimeout', 'Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('Given the BASICO quota (0 designs), When saving a design, Then the quota lock opens and nothing is saved', async () => {
    const { facade, tokens, controller } = setup();

    const saved = await facade.saveAndApplyCustomTemplate({ name: 'Mi estilo', baseTemplateId: 'minimal', tokens });

    expect(saved).toBeUndefined();
    expect(facade.viewState()).toBe('QUOTA_LOCKED_403');
    expect(facade.customTemplates()).toHaveLength(0);
    controller.expectNone(CUSTOM_TEMPLATES_URL);
  });

  it('Given a PRO quota and a demo session, When saving, applying, resetting and deleting, Then everything stays local', async () => {
    const { facade, tokens, controller } = setup();
    facade.quota.update((quota) => ({ ...quota, planCode: 'PRO' }));

    const saved = await facade.saveAndApplyCustomTemplate({ name: '  Mi estilo  ', baseTemplateId: 'minimal', tokens });

    expect(saved).toMatchObject({ id: 'custom-local-1', name: 'Mi estilo' });
    expect(facade.activeProfile().customTemplateId).toBe('custom-local-1');

    await facade.resetToBaseTemplate();
    expect(facade.activeProfile().customTemplateId ?? null).toBeNull();

    await facade.applyCustomTemplate('custom-local-1');
    expect(facade.activeProfile().customTemplateId).toBe('custom-local-1');

    await facade.deleteCustomTemplate('custom-local-1');
    expect(facade.customTemplates()).toHaveLength(0);
    expect(facade.activeProfile().customTemplateId ?? null).toBeNull();
    controller.verify();
  });

  it('Given the BASICO quota (0 designs), When previewing tokens, Then the draft is ignored', () => {
    const { facade, tokens } = setup();

    facade.previewCustomTokens(tokens);

    expect(facade.customTemplateDraftTokens()).toBeNull();
  });

  it('Given an unsaved design draft, When another profile is selected, Then the draft is discarded', () => {
    const { facade, tokens } = setup();
    facade.quota.update((quota) => ({ ...quota, planCode: 'PRO' }));
    facade.previewCustomTokens(tokens);
    expect(facade.customTemplateDraftTokens()).toBe(tokens);

    facade.selectProfile(facade.activeProfileId());

    expect(facade.customTemplateDraftTokens()).toBeNull();
  });

  it('Given an authenticated PRO account, When saving a new design, Then it is created and then assigned to the profile', async () => {
    const { facade, tokens, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), 'ana@symbio.io');
    facade.quota.update((quota) => ({ ...quota, planCode: 'PRO' }));
    const profileId = facade.activeProfileId();

    const done = facade.saveAndApplyCustomTemplate({ name: 'Mi estilo', baseTemplateId: 'minimal', tokens });
    const create = await next(controller, CUSTOM_TEMPLATES_URL);
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toMatchObject({ name: 'Mi estilo', baseTemplateId: 'minimal' });
    create.flush(savedDto('ct-1', tokens));
    const assign = await next(controller, `/api/v1/profiles/${profileId}/custom-template`);
    expect(assign.request.body).toEqual({ customTemplateId: 'ct-1' });
    assign.flush({ id: profileId, username: 'ana_dev', displayName: 'Ana', status: 'ACTIVE', customTemplateId: 'ct-1' });

    await expect(done).resolves.toMatchObject({ id: 'ct-1' });
    expect(facade.customTemplates().map((item) => item.id)).toEqual(['ct-1']);
    expect(facade.activeProfile().customTemplateId).toBe('ct-1');
    expect(facade.savingCustomTemplate()).toBe(false);
  });

  it('Given an existing design, When saving it again, Then it is updated in place instead of duplicated', async () => {
    const { facade, tokens, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), 'ana@symbio.io');
    facade.quota.update((quota) => ({ ...quota, planCode: 'PRO' }));
    const profileId = facade.activeProfileId();

    const done = facade.saveAndApplyCustomTemplate({ id: 'ct-1', name: 'Renombrado', baseTemplateId: 'minimal', tokens });
    const update = await next(controller, `${CUSTOM_TEMPLATES_URL}/ct-1`);
    expect(update.request.method).toBe('PATCH');
    update.flush({ ...savedDto('ct-1', tokens), name: 'Renombrado' });
    (await next(controller, `/api/v1/profiles/${profileId}/custom-template`)).flush({
      id: profileId, username: 'ana_dev', displayName: 'Ana', status: 'ACTIVE', customTemplateId: 'ct-1',
    });

    await done;
    expect(facade.customTemplates()).toHaveLength(1);
    expect(facade.customTemplates()[0].name).toBe('Renombrado');
  });

  it('Given the assignment fails after the design was created, When saving, Then the error surfaces and the saving flag is released', async () => {
    const { facade, tokens, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), 'ana@symbio.io');
    facade.quota.update((quota) => ({ ...quota, planCode: 'PRO' }));
    const profileId = facade.activeProfileId();

    const done = facade.saveAndApplyCustomTemplate({ name: 'Mi estilo', baseTemplateId: 'minimal', tokens });
    (await next(controller, CUSTOM_TEMPLATES_URL)).flush(savedDto('ct-1', tokens));
    (await next(controller, `/api/v1/profiles/${profileId}/custom-template`)).flush(
      { type: 'x', title: 'Boom', status: 500, detail: 'ERR_INTERNAL_500 detail', instance: '/x', code: 'ERR_INTERNAL_500', timestamp: 't', traceId: 'tr' },
      statusOf(500),
    );

    await expect(done).resolves.toBeUndefined();
    expect(facade.viewState()).toBe('ERROR');
    expect(facade.savingCustomTemplate()).toBe(false);
    expect(facade.activeProfile().customTemplateId ?? null).toBeNull();
  });

  it('Given an authenticated session, When deleting a design that the API rejects, Then the list is kept and the error shows', async () => {
    const { facade, tokens, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), 'ana@symbio.io');
    facade.customTemplates.set([savedDto('ct-1', tokens)]);

    const done = facade.deleteCustomTemplate('ct-1');
    (await next(controller, `${CUSTOM_TEMPLATES_URL}/ct-1`)).flush(
      { type: 'x', title: 'Gone', status: 404, detail: 'ERR_NOT_FOUND_404 detail', instance: '/x', code: 'ERR_NOT_FOUND_404', timestamp: 't', traceId: 'tr' },
      statusOf(404),
    );
    await done;

    expect(facade.customTemplates()).toHaveLength(1);
    expect(facade.viewState()).toBe('ERROR');
    expect(facade.savingCustomTemplate()).toBe(false);
  });

  it('Given an authenticated session, When the design is deleted, Then it leaves the list and the profile detaches from it', async () => {
    const { facade, tokens, auth, controller } = setup();
    auth.establishSession(fakeTokenPair(NOW + 900_000), 'ana@symbio.io');
    facade.customTemplates.set([savedDto('ct-1', tokens)]);
    facade.profiles.update((list) => list.map((item) => ({ ...item, customTemplateId: 'ct-1', customTokens: tokens })));

    const done = facade.deleteCustomTemplate('ct-1');
    const request = await next(controller, `${CUSTOM_TEMPLATES_URL}/ct-1`);
    expect(request.request.method).toBe('DELETE');
    request.flush(null, statusOf(204));
    await done;

    expect(facade.customTemplates()).toHaveLength(0);
    expect(facade.activeProfile().customTemplateId ?? null).toBeNull();
  });
});
