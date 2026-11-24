import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { BioLinkNode, UserProfileSummary } from '../../../../core/models/bio-link.model';
import { ThemeTemplate, toThemeCssVariables } from '../../../../core/models/theme-template.model';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { LiveDevicePreviewComponent } from './live-device-preview.component';

const PROFILE: UserProfileSummary = {
  id: 'prf-1',
  accountId: 'acc-1',
  username: 'valeria.arch',
  displayName: 'Valeria Montes',
  roleTitle: 'Arquitecta',
  bio: 'Diseño sistemas distribuidos.',
  avatarUrl: '/assets/valeria-portrait.svg',
  locationLabel: 'Madrid',
  status: 'ACTIVE',
  activeTemplateId: 'minimal',
  totalViews: 0,
  totalClicks: 0,
};

const SECTION: BioLinkNode = {
  id: 's1',
  kind: 'SECTION',
  title: 'Publicaciones',
  position: 1,
  isActive: true,
};
const LINK: BioLinkNode = {
  id: 'l1',
  kind: 'LINK',
  title: 'Guía hexagonal',
  subtitle: '',
  targetUrl: 'https://symbiolink.io/go/1',
  redirectSlug: '/go/1',
  actionLabel: 'Leer',
  position: 2,
  isActive: true,
  isQuotaLocked: false,
  clicksCount: 0,
  scheduleLabel: undefined,
};
const PAUSED: BioLinkNode = { ...LINK, id: 'l2', title: 'Pausado', isActive: false };
const SOCIAL: BioLinkNode = {
  id: 'g1',
  kind: 'SOCIAL_GROUP',
  title: 'Canales',
  position: 3,
  isActive: true,
  channels: [
    { platformName: 'GitHub', handleLabel: 'github.com/x', redirectSlug: '/go/gh' },
    { platformName: 'LinkedIn', handleLabel: 'in/x', redirectSlug: '/go/li' },
  ],
};

async function render(nodes: readonly BioLinkNode[]) {
  await TestBed.configureTestingModule({
    imports: [LiveDevicePreviewComponent],
    providers: [provideRouter([])],
  }).compileComponents();
  const theme: ThemeTemplate = TestBed.inject(ThemeEngineService).findById('dark');
  const fixture = TestBed.createComponent(LiveDevicePreviewComponent);
  fixture.componentRef.setInput('profile', PROFILE);
  fixture.componentRef.setInput('nodes', nodes);
  fixture.componentRef.setInput('theme', theme);
  fixture.componentRef.setInput('themeVariables', toThemeCssVariables(theme.tokens));
  fixture.detectChanges();
  return { root: fixture.nativeElement as HTMLElement, theme };
}

describe('LiveDevicePreviewComponent', () => {
  it('Given the theme variables, When rendered, Then the phone viewport carries --theme-bg', async () => {
    const { root, theme } = await render([LINK]);
    const phone = root.querySelector('[data-ui="phone-viewport"]');

    expect(phone instanceof HTMLElement && phone.style.getPropertyValue('--theme-bg')).toBe(
      theme.tokens.global.backgroundColor,
    );
  });

  it('Given active and paused nodes, When rendered, Then only active nodes produce rows', async () => {
    const { root } = await render([SECTION, LINK, PAUSED]);

    expect(root.querySelectorAll('.phone__heading')).toHaveLength(1);
    expect(root.querySelectorAll('app-public-link-row')).toHaveLength(1);
    expect(root.querySelector('.phone__footer')?.textContent).toContain('2 nodos activos');
  });

  it('Given a SOCIAL_GROUP node, When rendered, Then one compact row renders per channel', async () => {
    const { root } = await render([SOCIAL]);

    expect(root.querySelectorAll('app-public-link-row a.row--compact')).toHaveLength(2);
  });

  it('Given the phone, When rendered, Then it is inert and hidden from assistive tech while a summary exists', async () => {
    const { root } = await render([LINK]);
    const phone = root.querySelector('[data-ui="phone-viewport"]');

    expect(phone?.hasAttribute('inert')).toBe(true);
    expect(phone?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.sl-visually-hidden')?.textContent).toContain('1 nodos activos');
  });

  it('Given the profile, When rendered, Then the panel action links to its public route', async () => {
    const { root } = await render([LINK]);

    expect(root.querySelector('app-link-button a')?.getAttribute('href')).toBe('/valeria.arch');
  });

  it('Given the host, When rendered, Then it is a labelled complementary landmark', async () => {
    const { root } = await render([LINK]);

    expect(root.getAttribute('role')).toBe('complementary');
    expect(root.getAttribute('aria-label')).toBe('Previsualizador móvil en tiempo real');
  });

  it('Given interactive mode and Desktop toggle, When clicked, Then viewport expands and quick actions appear on selected node', async () => {
    await TestBed.configureTestingModule({
      imports: [LiveDevicePreviewComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    const theme = TestBed.inject(ThemeEngineService).findById('minimal');
    const fixture = TestBed.createComponent(LiveDevicePreviewComponent);
    fixture.componentRef.setInput('profile', PROFILE);
    fixture.componentRef.setInput('nodes', [LINK]);
    fixture.componentRef.setInput('theme', theme);
    fixture.componentRef.setInput('themeVariables', toThemeCssVariables(theme.tokens));
    fixture.componentRef.setInput('interactive', true);
    fixture.componentRef.setInput('selectedItemId', 'l1');
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const phone = root.querySelector('[data-ui="phone-viewport"]');
    expect(phone?.hasAttribute('inert')).toBe(false);
    expect(root.querySelector('.stage-quick-bar')).not.toBeNull();

    const desktopBtn = Array.from(root.querySelectorAll('.viewport-btn')).find((b) =>
      b.textContent?.includes('Desktop'),
    ) as HTMLButtonElement | undefined;
    desktopBtn?.click();
    fixture.detectChanges();
    expect(phone?.classList.contains('phone--desktop')).toBe(true);
  });
});
