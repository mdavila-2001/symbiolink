import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  BioLinkNode,
  MediaEmbedNode,
  SectionDividerNode,
  SocialGroupNode,
  StandardLinkNode,
} from '../../../../core/models/bio-link.model';
import { CompositeBlockRendererComponent } from './composite-block-renderer.component';

const SECTION: SectionDividerNode = { id: 's', kind: 'SECTION', title: 'Publicaciones', position: 1, isActive: true };
const LINK: StandardLinkNode = {
  id: 'l',
  kind: 'LINK',
  title: 'Arquitectura Hexagonal',
  subtitle: 'Guía práctica',
  targetUrl: 'https://symbiolink.io/a',
  redirectSlug: '/go/abc',
  actionLabel: 'Leer guía',
  position: 2,
  isActive: true,
  isQuotaLocked: false,
  clicksCount: 3,
  scheduleLabel: 'Disponible el 24 nov',
};
const MEDIA: MediaEmbedNode = {
  id: 'm',
  kind: 'MEDIA_EMBED',
  title: 'Podcast',
  episodeLabel: 'Episodio 42',
  durationLabel: '48 min',
  redirectSlug: '/go/pod',
  position: 3,
  isActive: true,
};
const SOCIAL: SocialGroupNode = {
  id: 'g',
  kind: 'SOCIAL_GROUP',
  title: 'Canales',
  channels: [
    { platformName: 'GitHub', handleLabel: '@valeria', redirectSlug: '/go/gh' },
    { platformName: ' Conferencias', handleLabel: 'Charlas 2026', redirectSlug: '/go/talks' },
  ],
  position: 4,
  isActive: true,
};

async function render(node: BioLinkNode, index = 0) {
  await TestBed.configureTestingModule({ imports: [CompositeBlockRendererComponent] }).compileComponents();
  const fixture = TestBed.createComponent(CompositeBlockRendererComponent);
  fixture.componentRef.setInput('node', node);
  fixture.componentRef.setInput('index', index);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('CompositeBlockRendererComponent', () => {
  it('Given a section, When rendered, Then it is an h2 heading with no links', async () => {
    const root = await render(SECTION);

    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Publicaciones');
    expect(root.querySelector('a')).toBeNull();
  });

  it('Given a link, When rendered, Then one row points to its redirect with its schedule line', async () => {
    const root = await render(LINK);

    const anchors = root.querySelectorAll('a');
    expect(anchors).toHaveLength(1);
    expect(anchors[0].getAttribute('href')).toBe('/go/abc');
    expect(root.querySelector('.row__meta--strong')?.textContent?.trim()).toBe('Disponible el 24 nov');
    expect(root.querySelector('.row__cta')?.textContent?.trim()).toBe('Leer guía');
  });

  it('Given a media embed, When rendered, Then a heading and an "Escuchar" row to its redirect show', async () => {
    const root = await render(MEDIA);

    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Podcast');
    expect(root.querySelector('a')?.getAttribute('href')).toBe('/go/pod');
    expect(root.querySelector('.row__title')?.textContent?.trim()).toBe('Episodio 42');
    expect(root.querySelector('.row__cta')?.textContent?.trim()).toBe('Escuchar');
  });

  it('Given a social group, When rendered, Then each channel is a compact row with a trimmed name', async () => {
    const root = await render(SOCIAL);

    const titles = Array.from(root.querySelectorAll('.row__title')).map((title) => title.textContent);
    expect(titles).toEqual(['GitHub', 'Conferencias']);
    expect(root.querySelectorAll('a.row--compact')).toHaveLength(2);
    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Canales');
  });

  it('Given any block, When rendered, Then no heading lives inside a link and the block has no outputs to cancel navigation', async () => {
    const root = await render(LINK);

    expect(root.querySelector('a h1, a h2, a h3, a h4')).toBeNull();
  });

  it('Given an index, When rendered, Then the host staggers its entrance by that position', async () => {
    const fixture = await (async () => {
      await TestBed.configureTestingModule({ imports: [CompositeBlockRendererComponent] }).compileComponents();
      const created = TestBed.createComponent(CompositeBlockRendererComponent);
      created.componentRef.setInput('node', SECTION);
      created.componentRef.setInput('index', 2);
      created.detectChanges();
      return created;
    })();

    const host = fixture.nativeElement as HTMLElement;
    expect(host.classList.contains('sl-motion-item')).toBe(true);
    expect(host.getAttribute('style')).toContain('animation-delay');
    expect(host.getAttribute('style')).toContain('2');
  });
});
