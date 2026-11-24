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

  it('Given a SOCIAL_GROUP with long GitHub and LinkedIn URLs, When rendered, Then rows preserve /go href, Abrir CTA and full URL title', async () => {
    const githubUrl = 'https://github.com/usuario-con-nombre-muy-largo-symbiolink';
    const linkedinUrl = 'https://www.linkedin.com/in/usuario-con-perfil-profesional-muy-largo';
    const root = await render({
      ...SOCIAL,
      channels: [
        { platformName: 'GitHub', handleLabel: githubUrl, redirectSlug: '/go/gh-long' },
        { platformName: 'LinkedIn', handleLabel: linkedinUrl, redirectSlug: '/go/li-long' },
      ],
    });

    const anchors = Array.from(root.querySelectorAll('ul.channels a.row--compact'));
    expect(anchors.map((a) => a.getAttribute('href'))).toEqual(['/go/gh-long', '/go/li-long']);
    expect(anchors.map((a) => a.querySelector('.row__cta')?.textContent?.trim())).toEqual(['Abrir', 'Abrir']);
    expect(anchors.map((a) => a.querySelector('.row__subtitle')?.getAttribute('title'))).toEqual([
      githubUrl,
      linkedinUrl,
    ]);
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

  it('Given SECTION body, When rendered, Then paragraph body renders', async () => {
    const richSection = await render({ ...SECTION, body: 'Arquitectura modular' });
    expect(richSection.querySelector('.block__body')?.textContent?.trim()).toBe('Arquitectura modular');
  });

  it('Given image MEDIA_EMBED node, When rendered, Then figure image and safe link render', async () => {
    const imageMedia = await render({
      id: 'm2',
      kind: 'MEDIA_EMBED',
      title: 'Diagrama Hexagonal',
      episodeLabel: 'Diagrama Hexagonal',
      durationLabel: '',
      redirectSlug: 'https://symbiolink.io/docs',
      imageUrl: '/api/v1/media/files/a/b/c.webp',
      altText: 'Diagrama de capas',
      linkUrl: 'https://symbiolink.io/docs',
      position: 4,
      isActive: true,
    });
    expect(imageMedia.querySelector('figure img')?.getAttribute('src')).toBe('/api/v1/media/files/a/b/c.webp');
    expect(imageMedia.querySelector('a.block__media-link')?.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('Given CONTACT node, When rendered, Then email, tel, location and website render', async () => {
    const contactRoot = await render({
      id: 'c1',
      kind: 'CONTACT',
      title: 'Contacto directo',
      email: 'hola@symbiolink.io',
      phone: '+59170001234',
      location: 'La Paz',
      website: 'https://symbiolink.io',
      position: 5,
      isActive: true,
    });
    expect(contactRoot.querySelector('a[href^="mailto:"]')?.textContent).toContain('hola@symbiolink.io');
    expect(contactRoot.querySelector('a[href^="tel:"]')).not.toBeNull();
    expect(contactRoot.querySelector('a[target="_blank"]')?.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('Given DIVIDER node, When rendered, Then styled separator with label and spacing variable renders', async () => {
    const dividerRoot = await render({
      id: 'd1',
      kind: 'DIVIDER',
      title: 'Proyectos destacados',
      style: 'DASHED',
      label: 'Proyectos destacados',
      spacingPx: 28,
      position: 6,
      isActive: true,
    });
    const divider = dividerRoot.querySelector('.block-divider') as HTMLElement | null;
    expect(divider?.getAttribute('data-style')).toBe('DASHED');
    expect(divider?.style.getPropertyValue('--divider-space')).toBe('28px');
    expect(dividerRoot.querySelector('hr.block-divider__line')).not.toBeNull();
    expect(dividerRoot.querySelector('.block-divider__label')?.textContent?.trim()).toBe('Proyectos destacados');
  });
});
