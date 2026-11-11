import { TestBed } from '@angular/core/testing';
import { Meta, Title } from '@angular/platform-browser';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { routes } from '../../../../app.routes';
import { AnalyticsBeaconService } from '../../../../core/services/analytics-beacon.service';
import { PublicProfilePageContainerComponent } from './public-profile-page-container.component';

async function render(username: string) {
  await TestBed.configureTestingModule({
    imports: [PublicProfilePageContainerComponent],
    providers: [
      provideRouter(routes),
      {
        provide: ActivatedRoute,
        useValue: { snapshot: { paramMap: convertToParamMap({ username }) } },
      },
    ],
  }).compileComponents();
  const fixture = TestBed.createComponent(PublicProfilePageContainerComponent);
  fixture.detectChanges();
  return fixture;
}

describe('PublicProfilePageContainerComponent', () => {
  it('Given an active username, When rendered, Then the single h1 is the display name', async () => {
    const fixture = await render('valeria.arch');
    const headings = (fixture.nativeElement as HTMLElement).querySelectorAll('h1');

    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toContain('Valeria Montes');
  });

  it('Given an active username, When rendered, Then the JSON-LD script describes a ProfilePage', async () => {
    await render('valeria.arch');
    const jsonLd = document.getElementById('symbiolink-jsonld');

    expect(jsonLd?.textContent).toContain('ProfilePage');
  });

  it('Given an active username, When initialised, Then the page is indexable', async () => {
    await render('valeria.arch');

    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('index, follow');
    expect(TestBed.inject(Title).getTitle()).toContain('Valeria Montes');
  });

  it('Given a suspended username, When rendered, Then the notice shows and robots is noindex', async () => {
    const fixture = await render('spam-account');
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('app-suspended-profile-notice')).toBeTruthy();
    expect(TestBed.inject(Meta).getTag('name="robots"')?.content).toBe('noindex, nofollow');
  });

  it('Given any profile, When rendered, Then the claim link points to /auth', async () => {
    const fixture = await render('valeria.arch');
    const claim = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('a')).find(
      (anchor) => anchor.textContent?.includes('Reclamar mi perfil'),
    );

    expect(claim?.getAttribute('href')).toBe('/auth');
  });

  it('Given an active profile, When rendered, Then the stage carries the theme id and --theme-bg', async () => {
    const fixture = await render('valeria.arch');
    const stage = (fixture.nativeElement as HTMLElement).querySelector('main.stage');

    expect(stage?.getAttribute('data-theme-id')).toBe('minimal');
    expect(stage instanceof HTMLElement && stage.style.getPropertyValue('--theme-bg')).not.toBe('');
  });

  it('Given an active profile, When rendered, Then there are no owner controls (theme switcher or studio link)', async () => {
    const fixture = await render('valeria.arch');
    const root = fixture.nativeElement as HTMLElement;
    const hrefs = Array.from(root.querySelectorAll('a')).map((anchor) =>
      anchor.getAttribute('href'),
    );

    expect(hrefs).not.toContain('/dashboard');
    expect(root.querySelector('[aria-label*="temas"]')).toBeNull();
  });

  it('Given the visible nodes, When rendered, Then one block renderer exists per active node', async () => {
    const fixture = await render('valeria.arch');
    const blocks = (fixture.nativeElement as HTMLElement).querySelectorAll(
      'app-composite-block-renderer',
    );

    expect(blocks.length).toBeGreaterThan(0);
    expect(blocks[1].getAttribute('style')).toContain('--sl-stagger-index: 1');
  });

  it('Given any state, When rendered, Then the footer names the profile', async () => {
    const fixture = await render('valeria.arch');

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.stage__footer')?.textContent,
    ).toContain('Valeria Montes');
  });

  it('Given an active profile, When initialised, Then it dispatches a visit beacon and sets OpenGraph tags', async () => {
    const sendBeaconMock = vi.fn().mockReturnValue(true);
    await TestBed.configureTestingModule({
      imports: [PublicProfilePageContainerComponent],
      providers: [
        provideRouter(routes),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ username: 'valeria.arch' }) } },
        },
        {
          provide: AnalyticsBeaconService,
          useValue: { sendVisitBeacon: sendBeaconMock },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(PublicProfilePageContainerComponent);
    fixture.detectChanges();

    expect(sendBeaconMock).toHaveBeenCalledWith(
      expect.objectContaining({
        profileId: 'prf-valeria-01',
        username: 'valeria.arch',
      }),
    );
    expect(TestBed.inject(Meta).getTag('property="og:type"')?.content).toBe('profile');
    expect(TestBed.inject(Meta).getTag('name="twitter:card"')?.content).toBe('summary_large_image');
  });

  it('Given a suspended profile, When initialised, Then it does not dispatch a visit beacon', async () => {
    const sendBeaconMock = vi.fn().mockReturnValue(true);
    await TestBed.configureTestingModule({
      imports: [PublicProfilePageContainerComponent],
      providers: [
        provideRouter(routes),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ username: 'spam-account' }) } },
        },
        {
          provide: AnalyticsBeaconService,
          useValue: { sendVisitBeacon: sendBeaconMock },
        },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(PublicProfilePageContainerComponent);
    fixture.detectChanges();

    expect(sendBeaconMock).not.toHaveBeenCalled();
  });
});
