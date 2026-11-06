import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PublicLinkButtonComponent } from './public-link-button.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [PublicLinkButtonComponent] }).compileComponents();
  const fixture = TestBed.createComponent(PublicLinkButtonComponent);
  fixture.componentRef.setInput('href', '/go/abc');
  fixture.componentRef.setInput('title', 'Arquitectura Hexagonal');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  return { fixture, root, anchor: root.querySelector('a') as HTMLAnchorElement };
}

describe('PublicLinkButtonComponent', () => {
  it('Given an href and a title, When rendered, Then a real anchor shows the title', async () => {
    const { anchor } = await render();

    expect(anchor.getAttribute('href')).toBe('/go/abc');
    expect(anchor.querySelector('.row__title')?.textContent?.trim()).toBe('Arquitectura Hexagonal');
  });

  it('Given a click, When dispatched, Then the molecule does not cancel the native navigation', async () => {
    const { root, anchor } = await render();
    let cancelledByMolecule = true;
    root.addEventListener('click', (event) => {
      cancelledByMolecule = event.defaultPrevented;
      event.preventDefault();
    });

    anchor.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

    expect(cancelledByMolecule).toBe(false);
  });

  it('Given a subtitle, a meta line and an action label, When rendered, Then each one is shown', async () => {
    const { root } = await render({ subtitle: 'Guía práctica', meta: 'Disponible el 24 nov', actionLabel: 'Leer' });

    const metas = Array.from(root.querySelectorAll('.row__meta')).map((meta) => meta.textContent?.trim());
    expect(metas).toEqual(['Guía práctica', 'Disponible el 24 nov']);
    expect(root.querySelector('.row__meta--strong')?.textContent?.trim()).toBe('Disponible el 24 nov');
    expect(root.querySelector('.row__cta')?.textContent?.trim()).toBe('Leer');
  });

  it('Given only a title, When rendered, Then no meta lines and no action pill exist', async () => {
    const { root } = await render();

    expect(root.querySelector('.row__meta')).toBeNull();
    expect(root.querySelector('.row__cta')).toBeNull();
  });

  it('Given the default density, When rendered, Then the row is comfortable; compact adds its modifier', async () => {
    const comfortable = await render();
    expect(comfortable.anchor.classList.contains('row--compact')).toBe(false);
    TestBed.resetTestingModule();

    const compact = await render({ density: 'compact' });
    expect(compact.anchor.classList.contains('row--compact')).toBe(true);
  });

  it('Given the title, When rendered, Then it is plain text and not a heading so the page keeps one h1', async () => {
    const { root } = await render();

    expect(root.querySelector('h1, h2, h3, h4')).toBeNull();
  });
});
