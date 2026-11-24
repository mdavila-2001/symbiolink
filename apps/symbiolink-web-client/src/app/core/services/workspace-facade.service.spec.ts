import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { CreateLinkCommand } from '../models/bio-link.model';
import { AuthStateService } from './auth-state.service';
import { WorkspaceFacadeService } from './workspace-facade.service';

const FIRST_INITIAL_LINK_ID = 'lnk-hexagonal-book';

function linkCommand(title: string): CreateLinkCommand {
  return { title, subtitle: '', targetUrl: 'https://symbiolink.io/articles/test' };
}

describe('WorkspaceFacadeService initial quota', () => {
  it('should report as many active links as the initial tree really has', () => {
    TestBed.configureTestingModule({});
    const facade = TestBed.inject(WorkspaceFacadeService);

    const activeLinks = facade
      .nodes()
      .filter((node) => node.isActive && node.kind !== 'SECTION').length;

    expect(facade.quota().usedActiveLinks).toBe(activeLinks);
  });
});

describe('WorkspaceFacadeService link creation', () => {
  it('should keep node ids and redirect slugs unique after removing and adding links', () => {
    TestBed.configureTestingModule({});
    const facade = TestBed.inject(WorkspaceFacadeService);
    facade.quota.update((current) => ({ ...current, planCode: 'PRO', maxProfiles: 10, maxActiveLinks: Number.POSITIVE_INFINITY }));

    facade.addLinkNode(linkCommand('A'));
    facade.addLinkNode(linkCommand('B'));
    facade.removeNode(FIRST_INITIAL_LINK_ID);
    facade.addLinkNode(linkCommand('C'));

    const ids = facade.nodes().map((node) => node.id);
    const slugs = facade
      .nodes()
      .flatMap((node) => (node.kind === 'LINK' ? [node.redirectSlug] : []));
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe('WorkspaceFacadeService positions', () => {
  it('should keep positions sequential after removing a node from the middle and adding one', () => {
    TestBed.configureTestingModule({});
    const facade = TestBed.inject(WorkspaceFacadeService);

    facade.removeNode(FIRST_INITIAL_LINK_ID);
    facade.addLinkNode(linkCommand('Nuevo'));

    const positions = facade.nodes().map((node) => node.position);
    expect(positions).toEqual(positions.map((_, index) => index + 1));
  });

  it('should reorder nodes via drag and drop and reassign sequential positions', () => {
    TestBed.configureTestingModule({});
    const facade = TestBed.inject(WorkspaceFacadeService);
    const initialIds = facade.nodes().map((n) => n.id);
    const firstId = initialIds[0];
    const thirdId = initialIds[2];

    facade.reorderNodes(firstId, thirdId);

    const updatedIds = facade.nodes().map((n) => n.id);
    expect(updatedIds[2]).toBe(firstId);
    expect(facade.nodes().map((n) => n.position)).toEqual(
      updatedIds.map((_, idx) => idx + 1),
    );
  });
});

describe('WorkspaceFacadeService activation quota', () => {
  it('should not reactivate a paused link when the plan limit is reached', () => {
    TestBed.configureTestingModule({});
    const facade = TestBed.inject(WorkspaceFacadeService);
    facade.deactivateNode(FIRST_INITIAL_LINK_ID);
    facade.addLinkNode(linkCommand('Ocupa el cupo'));

    facade.activateNode(FIRST_INITIAL_LINK_ID);

    const paused = facade.nodes().find((node) => node.id === FIRST_INITIAL_LINK_ID);
    expect(paused?.isActive).toBe(false);
    expect(facade.quota().usedActiveLinks).toBe(facade.quota().maxActiveLinks);
    expect(facade.viewState()).toBe('QUOTA_LOCKED_403');
  });

  it('should reactivate a paused link while there is room in the plan', () => {
    TestBed.configureTestingModule({});
    const facade = TestBed.inject(WorkspaceFacadeService);
    facade.deactivateNode(FIRST_INITIAL_LINK_ID);

    facade.activateNode(FIRST_INITIAL_LINK_ID);

    const reactivated = facade.nodes().find((node) => node.id === FIRST_INITIAL_LINK_ID);
    expect(reactivated?.isActive).toBe(true);
    expect(facade.viewState()).toBe('LOADED');
  });
});

describe('WorkspaceFacadeService subscription lifecycle signals', () => {
  it('Given a PAST_DUE plan without pastDueSince, When evaluated, Then isPastDue is true and pastDueDaysRemaining is undefined', () => {
    TestBed.configureTestingModule({});
    const facade = TestBed.inject(WorkspaceFacadeService);

    facade.accountPlan.set({
      subscriptionId: 'sub-1',
      accountId: 'acc-1',
      tier: 'PRO',
      name: 'Plan Pro',
      status: 'PAST_DUE',
      price: 9.99,
      currency: 'USD',
      currentPeriodStart: '2026-11-01T10:00:00Z',
      currentPeriodEnd: null,
      entitlements: {
        maxProfiles: 10,
        maxActiveLinks: -1,
        premiumTemplates: true,
        removeBranding: true,
        scheduledLinks: true,
        advancedAnalytics: true,
      },
    });

    expect(facade.isPastDue()).toBe(true);
    expect(facade.pastDueDaysRemaining()).toBeUndefined();
    expect(facade.isCancelAtPeriodEnd()).toBe(false);
    expect(facade.currentPeriodEnd()).toBeUndefined();
  });

  it('Given a plan marked with cancelAtPeriodEnd and currentPeriodEnd, When evaluated, Then computed signals reflect them', () => {
    TestBed.configureTestingModule({});
    const facade = TestBed.inject(WorkspaceFacadeService);

    facade.accountPlan.set({
      subscriptionId: 'sub-1',
      accountId: 'acc-1',
      tier: 'PRO',
      name: 'Plan Pro',
      status: 'ACTIVE',
      price: 9.99,
      currency: 'USD',
      currentPeriodStart: '2026-11-01T10:00:00Z',
      currentPeriodEnd: '2026-12-01T10:00:00Z',
      cancelAtPeriodEnd: true,
      entitlements: {
        maxProfiles: 10,
        maxActiveLinks: -1,
        premiumTemplates: true,
        removeBranding: true,
        scheduledLinks: true,
        advancedAnalytics: true,
      },
    });

    expect(facade.isCancelAtPeriodEnd()).toBe(true);
    expect(facade.currentPeriodEnd()).toBe('2026-12-01T10:00:00Z');
  });
});

describe('WorkspaceFacadeService ephemeral theme preview', () => {
  it('Given a catalog preview, When switching profile, Then ephemeral theme preview resets cleanly', () => {
    TestBed.configureTestingModule({});
    const facade = TestBed.inject(WorkspaceFacadeService);
    const active = facade.activeTheme();
    facade.previewCatalogTemplate({ ...active, id: 'creator', name: 'Creator Vibrant', isPremium: true });

    expect(facade.previewingTemplate()?.id).toBe('creator');
    expect(facade.activeProfile().activeTemplateId).toBe('minimal');

    facade.selectProfile('prf-other');
    expect(facade.previewingTemplate()).toBeNull();
    expect(facade.customTemplateDraftTokens()).toBeNull();
  });

  it('Given a BASICO user previewing a PRO theme, When selecting it to apply, Then quota locks and ephemeral preview clears', () => {
    TestBed.configureTestingModule({});
    const facade = TestBed.inject(WorkspaceFacadeService);
    const active = facade.activeTheme();
    const proTheme = { ...active, id: 'creator', name: 'Creator Vibrant', isPremium: true };
    facade.previewCatalogTemplate(proTheme);
    expect(facade.previewingTemplate()?.id).toBe('creator');

    facade.selectTemplate(proTheme);
    expect(facade.viewState()).toBe('QUOTA_LOCKED_403');
    expect(facade.previewingTemplate()).toBeNull();
    expect(facade.activeProfile().activeTemplateId).toBe('minimal');
  });
});

function fakeJwtFor(sub: string): string {
  const header = btoa(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({ sub, jti: 'jti-1', role: 'ROLE_USER', exp: Math.floor(Date.now() / 1000) + 900 }),
  );
  return `${header}.${payload}.sig`;
}

describe('WorkspaceFacadeService plan request deduplication', () => {
  it('Given a fresh signIn, When syncAccountPlan runs immediately, Then GET /plans/me is not duplicated', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const facade = TestBed.inject(WorkspaceFacadeService);
    const auth = TestBed.inject(AuthStateService);
    const http = TestBed.inject(HttpTestingController);
    auth.establishSession(
      { accessToken: fakeJwtFor('acc-dedup'), refreshToken: 'ref-1', tokenType: 'Bearer', expiresIn: 900 },
      'a@b.io',
    );

    const loadPromise = facade.loadAccountPlan();
    const planReq = http.expectOne('/api/v1/plans/me');
    planReq.flush({
      subscriptionId: 'sub-1',
      accountId: 'acc-dedup',
      tier: 'BASICO',
      name: 'Plan Básico',
      status: 'ACTIVE',
      price: 0,
      currency: 'USD',
      currentPeriodStart: '2026-11-01T00:00:00Z',
      currentPeriodEnd: null,
      entitlements: {
        maxProfiles: 1,
        maxActiveLinks: 5,
        premiumTemplates: false,
        removeBranding: false,
        scheduledLinks: false,
        advancedAnalytics: false,
      },
    });
    await loadPromise;

    const syncPromise = facade.syncAccountPlan();
    http.expectNone('/api/v1/plans/me');
    const profilesReq = http.expectOne('/api/v1/profiles');
    profilesReq.flush([]);
    await syncPromise;
    http.verify();
  });
});
