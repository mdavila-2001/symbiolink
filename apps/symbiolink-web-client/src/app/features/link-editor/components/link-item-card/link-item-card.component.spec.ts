import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { BioLinkNode, LinkId } from '../../../../core/models/bio-link.model';
import { LinkItemCardComponent } from './link-item-card.component';

const LINK: BioLinkNode = {
  id: 'lnk-1',
  kind: 'LINK',
  title: 'Guía hexagonal',
  subtitle: 'Puertos y adaptadores',
  targetUrl: 'https://symbiolink.io/go/1',
  redirectSlug: '/go/1',
  actionLabel: 'Leer',
  position: 1,
  isActive: true,
  isQuotaLocked: false,
  clicksCount: 1842,
  scheduleLabel: undefined,
};
const PAUSED_LINK: BioLinkNode = { ...LINK, id: 'lnk-2', isActive: false };
const MEDIA: BioLinkNode = {
  id: 'med-1',
  kind: 'MEDIA_EMBED',
  title: 'Episodio 42',
  episodeLabel: 'Podcast · Temporada 4',
  durationLabel: '48 min',
  redirectSlug: '/go/ep42',
  position: 2,
  isActive: true,
};
const SECTION: BioLinkNode = {
  id: 'sec-1',
  kind: 'SECTION',
  title: 'Publicaciones',
  position: 3,
  isActive: true,
};

interface CardInputs {
  readonly node: BioLinkNode;
  readonly isFirst?: boolean;
  readonly isLast?: boolean;
  readonly isDragging?: boolean;
}

async function render(inputs: CardInputs) {
  await TestBed.configureTestingModule({ imports: [LinkItemCardComponent] }).compileComponents();
  const fixture = TestBed.createComponent(LinkItemCardComponent);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  const events: Record<string, LinkId[]> = {
    up: [],
    down: [],
    on: [],
    off: [],
    remove: [],
    dragStart: [],
    dropOn: [],
  };
  const card = fixture.componentInstance;
  card.moveUpRequested.subscribe((id) => events['up'].push(id));
  card.moveDownRequested.subscribe((id) => events['down'].push(id));
  card.activationRequested.subscribe((id) => events['on'].push(id));
  card.deactivationRequested.subscribe((id) => events['off'].push(id));
  card.deleteRequested.subscribe((id) => events['remove'].push(id));
  card.dragStarted.subscribe((id) => events['dragStart'].push(id));
  card.dragDroppedOn.subscribe((id) => events['dropOn'].push(id));
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const byLabel = (prefix: string): HTMLButtonElement | null =>
    root.querySelector<HTMLButtonElement>(`button[aria-label^="${prefix}"]`);
  const byText = (text: string): HTMLButtonElement | undefined =>
    Array.from(root.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === text,
    );
  return { root, events, byLabel, byText };
}

describe('LinkItemCardComponent', () => {
  it('Given an active LINK node, When rendered, Then a Visible badge and the click count show', async () => {
    const { root } = await render({ node: LINK });

    expect(root.querySelector('app-badge')?.textContent?.trim()).toBe('Visible');
    expect(root.querySelector('.card__meta')?.textContent).toContain('1842 clics registrados');
  });

  it('Given totalProfileClicks and isTopPerformed, When rendered, Then share percentage, bar and Top #1 badge appear', async () => {
    await TestBed.configureTestingModule({ imports: [LinkItemCardComponent] }).compileComponents();
    const fixture = TestBed.createComponent(LinkItemCardComponent);
    fixture.componentRef.setInput('node', LINK);
    fixture.componentRef.setInput('totalProfileClicks', 3684);
    fixture.componentRef.setInput('isTopPerformed', true);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Más interactuado · Top #1');
    expect(root.textContent).toContain('50 % del total');
    expect(root.querySelector('.card__bar-fill')).not.toBeNull();
  });

  it('Given isFirst, When rendered, Then move up is disabled and move down is enabled', async () => {
    const { byLabel } = await render({ node: LINK, isFirst: true });

    expect(byLabel('Subir')?.disabled).toBe(true);
    expect(byLabel('Bajar')?.disabled).toBe(false);
  });

  it('Given the delete button, When pressed, Then deleteRequested emits the node id', async () => {
    const { byLabel, events } = await render({ node: LINK });
    byLabel('Eliminar')?.click();

    expect(events['remove']).toEqual(['lnk-1']);
  });

  it('Given a paused node, When the toggle is pressed, Then activationRequested emits', async () => {
    const { root, byText, events } = await render({ node: PAUSED_LINK });
    byText('Activar')?.click();

    expect(root.querySelector('app-badge')?.textContent?.trim()).toBe('Pausado');
    expect(events['on']).toEqual(['lnk-2']);
  });

  it('Given an active node, When the toggle is pressed, Then deactivationRequested emits', async () => {
    const { byText, events } = await render({ node: LINK });
    byText('Pausar')?.click();

    expect(events['off']).toEqual(['lnk-1']);
  });

  it('Given a MEDIA_EMBED node, When rendered, Then the meta shows episode and duration', async () => {
    const { root } = await render({ node: MEDIA });

    expect(root.querySelector('.card__meta')?.textContent).toContain(
      'Podcast · Temporada 4 · 48 min',
    );
  });

  it('Given a SECTION node, When rendered, Then the meta says it is a divider', async () => {
    const { root } = await render({ node: SECTION });

    expect(root.querySelector('.card__meta')?.textContent).toContain('Divisor de sección');
  });

  it('Given the move buttons, When pressed, Then the matching events emit the id', async () => {
    const { byLabel, events } = await render({ node: LINK });
    byLabel('Subir')?.click();
    byLabel('Bajar')?.click();

    expect(events['up']).toEqual(['lnk-1']);
    expect(events['down']).toEqual(['lnk-1']);
  });

  it('Given a card, When dragged and dropped, Then dragStarted and dragDroppedOn emit the node id', async () => {
    const { root, events } = await render({ node: LINK, isDragging: true });
    const article = root.querySelector('article.card') as HTMLElement;

    expect(article.getAttribute('draggable')).toBe('true');
    expect(article.classList.contains('card--dragging')).toBe(true);
    expect(root.querySelector('.card__drag-handle')).toBeTruthy();

    article.dispatchEvent(new Event('dragstart'));
    article.dispatchEvent(new Event('dragover', { cancelable: true }));
    article.dispatchEvent(new Event('drop', { cancelable: true }));

    expect(events['dragStart']).toEqual(['lnk-1']);
    expect(events['dropOn']).toEqual(['lnk-1']);
  });

  it('Given a LINK node, When Editar is submitted with valid values, Then updateRequested emits', async () => {
    await TestBed.configureTestingModule({ imports: [LinkItemCardComponent] }).compileComponents();
    const fixture = TestBed.createComponent(LinkItemCardComponent);
    fixture.componentRef.setInput('node', LINK);
    const updates: unknown[] = [];
    fixture.componentInstance.updateRequested.subscribe((cmd) => updates.push(cmd));
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button[aria-label^="Editar"]')?.click();
    fixture.detectChanges();

    const titleInput = root.querySelector<HTMLInputElement>('input[aria-label="Editar título"]')!;
    titleInput.value = 'Guía Hexagonal v2';
    titleInput.dispatchEvent(new Event('input'));
    const urlInput = root.querySelector<HTMLInputElement>('input[aria-label="Editar URL de destino"]')!;
    urlInput.value = 'https://symbiolink.io/go/v2';
    urlInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    root.querySelector('form.card__edit-form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    expect(updates).toEqual([
      {
        id: 'lnk-1',
        title: 'Guía Hexagonal v2',
        subtitle: 'Puertos y adaptadores',
        targetUrl: 'https://symbiolink.io/go/v2',
      },
    ]);
  });

  it('Given a LINK node, When Programar is opened and Limpiar horario pressed, Then scheduleRequested emits nulls', async () => {
    await TestBed.configureTestingModule({ imports: [LinkItemCardComponent] }).compileComponents();
    const fixture = TestBed.createComponent(LinkItemCardComponent);
    fixture.componentRef.setInput('node', LINK);
    const schedules: unknown[] = [];
    fixture.componentInstance.scheduleRequested.subscribe((cmd) => schedules.push(cmd));
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    root.querySelector<HTMLButtonElement>('button[aria-label^="Programar"]')?.click();
    fixture.detectChanges();

    const clearBtn = Array.from(root.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Limpiar horario'),
    );
    clearBtn?.click();

    expect(schedules).toEqual([{ id: 'lnk-1', scheduleStart: null, scheduleEnd: null }]);
  });
});
