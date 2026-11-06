import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { BioLinkNode } from '../../../../core/models/bio-link.model';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { WorkspaceFacadeService } from '../../../../core/services/workspace-facade.service';
import { LiveDevicePreviewComponent, toPreviewRows } from './live-device-preview.component';

function setup() {
  const facade = TestBed.inject(WorkspaceFacadeService);
  const engine = TestBed.inject(ThemeEngineService);
  return { facade, engine, nodes: facade.nodes(), theme: facade.activeTheme(), profile: facade.activeProfile() };
}

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({
    imports: [LiveDevicePreviewComponent],
    providers: [provideRouter([])],
  }).compileComponents();
  const { facade, engine, nodes, theme, profile } = setup();
  const fixture = TestBed.createComponent(LiveDevicePreviewComponent);
  fixture.componentRef.setInput('profile', profile);
  fixture.componentRef.setInput('nodes', nodes);
  fixture.componentRef.setInput('theme', theme);
  fixture.componentRef.setInput('themeVariables', { '--theme-bg': '#123456' });
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  return { fixture, root: fixture.nativeElement as HTMLElement, facade, engine, nodes, theme, profile };
}

describe('toPreviewRows', () => {
  it('Given every node kind and one inactive link, When rows are built, Then only active nodes appear in order', () => {
    const { nodes } = setup();
    const inactive: BioLinkNode = { ...(nodes.find((node) => node.kind === 'LINK') as BioLinkNode), id: 'x', isActive: false };

    const rows = toPreviewRows([...nodes, inactive]);

    expect(rows.map((row) => row.kind)).toEqual(['heading', 'link', 'link', 'link', 'link', 'link', 'link', 'link']);
    expect(rows.some((row) => row.kind === 'link' && row.title === inactive.title && row.href === '/go/x')).toBe(false);
  });

  it('Given a social group, When rows are built, Then there is one trimmed row per channel', () => {
    const { nodes } = setup();
    const social = nodes.find((node) => node.kind === 'SOCIAL_GROUP');
    if (social?.kind !== 'SOCIAL_GROUP') {
      throw new Error('demo data has no social group');
    }

    const rows = toPreviewRows([social]);

    expect(rows).toHaveLength(social.channels.length);
    expect(rows.every((row) => row.kind === 'link' && row.title === row.title.trim())).toBe(true);
  });

  it('Given no nodes, When rows are built, Then the list is empty', () => {
    expect(toPreviewRows([])).toEqual([]);
  });
});

describe('LiveDevicePreviewComponent', () => {
  it('Given the active theme, When rendered, Then the panel names the theme and links to the public page', async () => {
    const { root, theme, profile } = await render();

    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Espejo móvil en vivo');
    expect(root.textContent).toContain(`Tema: ${theme.name} (${theme.studioAlias})`);
    expect(root.querySelector('app-link-button a')?.getAttribute('href')).toBe(`/${profile.username}`);
  });

  it('Given the theme variables input, When rendered, Then the phone viewport carries them without any service', async () => {
    const { root } = await render();

    const phone = root.querySelector('[data-ui="phone-viewport"]') as HTMLElement;
    expect(phone.getAttribute('style')).toContain('--theme-bg');
    expect(phone.style.getPropertyValue('--theme-bg')).toBe('#123456');
  });

  it('Given the mirror, When rendered, Then it is display only: inert and hidden from assistive technology', async () => {
    const { root } = await render();

    const phone = root.querySelector('[data-ui="phone-viewport"]') as HTMLElement;
    expect(phone.hasAttribute('inert')).toBe(true);
    expect(phone.getAttribute('aria-hidden')).toBe('true');
  });

  it('Given the profile, When rendered, Then a small avatar and the public address show', async () => {
    const { root, profile } = await render();

    const image = root.querySelector('app-avatar img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe(profile.avatarUrl);
    expect(image.getAttribute('alt')).toBe(`Retrato de ${profile.displayName}`);
    expect(root.textContent).toContain(`symbiolink.io/${profile.username}`);
  });

  it('Given the nodes, When rendered, Then compact rows mirror them and the footer counts the active ones', async () => {
    const { root, nodes } = await render();

    const active = nodes.filter((node) => node.isActive).length;
    expect(root.querySelectorAll('app-public-link-button a.row--compact').length).toBeGreaterThan(0);
    expect(root.textContent).toContain(`Sincronizado con ${active} nodos activos`);
  });
});
