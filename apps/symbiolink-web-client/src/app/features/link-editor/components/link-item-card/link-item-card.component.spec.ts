import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  BioLinkNode,
  MediaEmbedNode,
  SectionDividerNode,
  SocialGroupNode,
  StandardLinkNode,
} from '../../../../core/models/bio-link.model';
import { LinkItemCardComponent } from './link-item-card.component';

const LINK: StandardLinkNode = {
  id: 'link-1',
  kind: 'LINK',
  title: 'Mi enlace',
  subtitle: 'Descripción',
  targetUrl: 'https://symbiolink.io/a',
  redirectSlug: '/go/abc',
  actionLabel: 'Abrir',
  position: 1,
  isActive: true,
  isQuotaLocked: false,
  clicksCount: 7,
  scheduleLabel: undefined,
};
const SECTION: SectionDividerNode = { id: 'sec-1', kind: 'SECTION', title: 'Publicaciones', position: 2, isActive: true };
const MEDIA: MediaEmbedNode = {
  id: 'med-1',
  kind: 'MEDIA_EMBED',
  title: 'Podcast',
  episodeLabel: 'Episodio 42',
  durationLabel: '48 min',
  redirectSlug: '/go/pod',
  position: 3,
  isActive: true,
};
const SOCIAL: SocialGroupNode = {
  id: 'soc-1',
  kind: 'SOCIAL_GROUP',
  title: 'Canales',
  channels: [
    { platformName: 'GitHub', handleLabel: '@v', redirectSlug: '/go/gh' },
    { platformName: 'Mastodon', handleLabel: '@v', redirectSlug: '/go/ma' },
    { platformName: 'Talks', handleLabel: '@v', redirectSlug: '/go/ta' },
  ],
  position: 4,
  isActive: true,
};

async function render(node: BioLinkNode = LINK, inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [LinkItemCardComponent] }).compileComponents();
  const fixture = TestBed.createComponent(LinkItemCardComponent);
  fixture.componentRef.setInput('node', node);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const button = (label: string): HTMLButtonElement => {
    const found = Array.from(root.querySelectorAll('button')).find(
      (candidate) => candidate.getAttribute('aria-label') === label || candidate.textContent?.trim() === label,
    );
    if (found === undefined) {
      throw new Error(`No button "${label}"`);
    }
    return found;
  };
  const collect = <T>(output: { subscribe: (callback: (value: T) => void) => unknown }): T[] => {
    const values: T[] = [];
    output.subscribe((value) => values.push(value));
    return values;
  };
  return { fixture, root, button, collect };
}

describe('LinkItemCardComponent', () => {
  it('Given an active link, When rendered, Then it shows "Visible", the click count and a "Pausar" action', async () => {
    const { root, button } = await render();

    expect(root.textContent).toContain('Visible');
    expect(root.textContent).toContain('7 clics registrados');
    expect(button('Pausar')).toBeTruthy();
  });

  it('Given an inactive link, When rendered, Then it shows "Pausado" and an "Activar" action', async () => {
    const { root, button } = await render({ ...LINK, isActive: false });

    expect(root.textContent).toContain('Pausado');
    expect(button('Activar')).toBeTruthy();
  });

  it('Given a schedule label, When rendered, Then an accent chip shows it', async () => {
    const { root } = await render({ ...LINK, scheduleLabel: 'Hasta el 30 nov' });

    expect(root.querySelector('.chip--accent')?.textContent).toContain('Hasta el 30 nov');
  });

  it.each([
    ['a section', SECTION, 'Divisor de sección'],
    ['a media embed', MEDIA, 'Episodio 42 · 48 min'],
    ['a social group', SOCIAL, '3 destinos activos'],
  ] as const)('Given %s, When rendered, Then the meta line describes it', async (_label, node, expected) => {
    const { root } = await render(node);

    expect(root.querySelector('.card__meta')?.textContent).toContain(expected);
  });

  it('Given the first item, When rendered, Then "Subir" is disabled and "Bajar" is not', async () => {
    const { button } = await render(LINK, { isFirst: true });

    expect(button('Subir posición de Mi enlace').disabled).toBe(true);
    expect(button('Bajar posición de Mi enlace').disabled).toBe(false);
  });

  it('Given the last item, When rendered, Then "Bajar" is disabled', async () => {
    const { button } = await render(LINK, { isLast: true });

    expect(button('Bajar posición de Mi enlace').disabled).toBe(true);
  });

  it('Given the move buttons, When clicked, Then moveUpRequested and moveDownRequested emit the id', async () => {
    const { fixture, button, collect } = await render();
    const up = collect<string>(fixture.componentInstance.moveUpRequested);
    const down = collect<string>(fixture.componentInstance.moveDownRequested);

    button('Subir posición de Mi enlace').click();
    button('Bajar posición de Mi enlace').click();

    expect([up, down]).toEqual([['link-1'], ['link-1']]);
  });

  it('Given an active link, When the toggle is pressed, Then deactivationRequested emits the id', async () => {
    const { fixture, button, collect } = await render();
    const deactivated = collect<string>(fixture.componentInstance.deactivationRequested);
    const activated = collect<string>(fixture.componentInstance.activationRequested);

    button('Pausar').click();

    expect(deactivated).toEqual(['link-1']);
    expect(activated).toEqual([]);
  });

  it('Given an inactive link, When the toggle is pressed, Then activationRequested emits the id', async () => {
    const { fixture, button, collect } = await render({ ...LINK, isActive: false });
    const activated = collect<string>(fixture.componentInstance.activationRequested);

    button('Activar').click();

    expect(activated).toEqual(['link-1']);
  });

  it('Given the delete button, When clicked, Then deleteRequested emits the id and the button names its target', async () => {
    const { fixture, button, collect } = await render();
    const deleted = collect<string>(fixture.componentInstance.deleteRequested);

    button('Eliminar Mi enlace').click();

    expect(deleted).toEqual(['link-1']);
  });
});
