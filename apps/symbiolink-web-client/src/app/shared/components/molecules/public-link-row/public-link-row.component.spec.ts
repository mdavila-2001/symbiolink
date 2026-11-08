import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PublicLinkRowComponent } from './public-link-row.component';

async function render(inputs: Record<string, unknown>): Promise<HTMLElement> {
  await TestBed.configureTestingModule({ imports: [PublicLinkRowComponent] }).compileComponents();
  const fixture = TestBed.createComponent(PublicLinkRowComponent);
  fixture.componentRef.setInput('href', '/go/abc');
  fixture.componentRef.setInput('title', 'Guía de arquitectura');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PublicLinkRowComponent', () => {
  it('Given an href, When rendered, Then a real anchor points to it and no button exists', async () => {
    const root = await render({});

    expect(root.querySelector('a.row')?.getAttribute('href')).toBe('/go/abc');
    expect(root.querySelector('button')).toBeNull();
  });

  it('Given subtitle, meta and actionLabel, When rendered, Then all three show', async () => {
    const root = await render({
      subtitle: 'Resumen',
      meta: 'Disponible el 24 nov',
      actionLabel: 'Leer',
    });

    expect(root.querySelector('.row__subtitle')?.textContent?.trim()).toBe('Resumen');
    expect(root.querySelector('.row__meta')?.textContent?.trim()).toBe('Disponible el 24 nov');
    expect(root.querySelector('.row__cta')?.textContent?.trim()).toBe('Leer');
  });

  it('Given none of subtitle, meta and actionLabel, When rendered, Then none of them render', async () => {
    const root = await render({});

    expect(root.querySelector('.row__subtitle')).toBeNull();
    expect(root.querySelector('.row__meta')).toBeNull();
    expect(root.querySelector('.row__cta')).toBeNull();
  });

  it('Given density compact, When rendered, Then the anchor has class row--compact', async () => {
    const root = await render({ density: 'compact' });

    expect(root.querySelector('a')?.classList.contains('row--compact')).toBe(true);
  });

  it('Given a click, When dispatched, Then the event is not default-prevented', async () => {
    const root = await render({ href: '#destino' });
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    root.querySelector('a')?.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(false);
  });
});
