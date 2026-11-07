import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { BioLinkNode } from '../../../../core/models/bio-link.model';
import { CompositeBlockRendererComponent } from './composite-block-renderer.component';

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
  title: 'Workshop en vivo',
  subtitle: 'Entrega garantizada',
  targetUrl: 'https://symbiolink.io/go/1',
  redirectSlug: '/go/1',
  actionLabel: 'Reservar plaza',
  position: 2,
  isActive: true,
  isQuotaLocked: false,
  clicksCount: 0,
  scheduleLabel: 'Disponible el 24 nov, 18:00 CET',
};
const MEDIA: BioLinkNode = {
  id: 'm1',
  kind: 'MEDIA_EMBED',
  title: 'Podcast de ingeniería',
  episodeLabel: 'Episodio 42',
  durationLabel: '48 min',
  redirectSlug: '/go/ep42',
  position: 3,
  isActive: true,
};
const SOCIAL: BioLinkNode = {
  id: 'g1',
  kind: 'SOCIAL_GROUP',
  title: 'Canales',
  position: 4,
  isActive: true,
  channels: [
    { platformName: 'GitHub', handleLabel: 'github.com/x', redirectSlug: '/go/gh' },
    { platformName: 'LinkedIn', handleLabel: 'in/x', redirectSlug: '/go/li' },
    { platformName: 'Conferencias', handleLabel: 'charlas', redirectSlug: '/go/talks' },
  ],
};

async function render(node: BioLinkNode, index = 0) {
  await TestBed.configureTestingModule({
    imports: [CompositeBlockRendererComponent],
  }).compileComponents();
  const fixture = TestBed.createComponent(CompositeBlockRendererComponent);
  fixture.componentRef.setInput('node', node);
  fixture.componentRef.setInput('index', index);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('CompositeBlockRendererComponent', () => {
  it('Given a SECTION node, When rendered, Then an h2 shows its title and no row renders', async () => {
    const root = await render(SECTION);

    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Publicaciones');
    expect(root.querySelector('app-public-link-row')).toBeNull();
  });

  it('Given a LINK node with schedule, When rendered, Then one row has the schedule as meta and a real href', async () => {
    const root = await render(LINK);

    expect(root.querySelectorAll('app-public-link-row')).toHaveLength(1);
    expect(root.querySelector('.row__meta')?.textContent?.trim()).toBe(
      'Disponible el 24 nov, 18:00 CET',
    );
    expect(root.querySelector('a.row')?.getAttribute('href')).toBe('/go/1');
  });

  it('Given a MEDIA_EMBED node, When rendered, Then the heading is the title and the row says Escuchar', async () => {
    const root = await render(MEDIA);

    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Podcast de ingeniería');
    expect(root.querySelector('.row__cta')?.textContent?.trim()).toBe('Escuchar');
    expect(root.querySelector('.row__title')?.textContent?.trim()).toBe('Episodio 42');
  });

  it('Given a SOCIAL_GROUP with three channels, When rendered, Then three compact rows render inside a list', async () => {
    const root = await render(SOCIAL);

    expect(root.querySelectorAll('ul.channels li app-public-link-row a.row--compact')).toHaveLength(
      3,
    );
  });

  it('Given index 2, When rendered, Then the host exposes --sl-stagger-index 2 and the motion class', async () => {
    const root = await render(LINK, 2);

    expect(root.style.getPropertyValue('--sl-stagger-index')).toBe('2');
    expect(root.classList.contains('sl-motion-item')).toBe(true);
  });

  it('Given any node, When rendered, Then no click handler blocks navigation', async () => {
    const root = await render(LINK);
    const anchor = root.querySelector('a.row');
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    anchor?.setAttribute('href', '#destino');
    anchor?.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
  });
});
