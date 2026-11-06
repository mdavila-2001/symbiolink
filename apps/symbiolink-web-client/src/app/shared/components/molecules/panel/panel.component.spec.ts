import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PanelComponent } from './panel.component';

@Component({
  selector: 'app-panel-host',
  standalone: true,
  imports: [PanelComponent],
  template: `
    <app-panel title="Nodos" description="Orden del árbol">
      <span panelActions class="probe-actions">6 nodos</span>
      <p class="probe-body">Contenido</p>
      <button panelFooter class="probe-footer">Guardar</button>
    </app-panel>
  `,
})
class HostComponent {}

async function render(inputs: Record<string, unknown> = {}): Promise<HTMLElement> {
  await TestBed.configureTestingModule({ imports: [PanelComponent] }).compileComponents();
  const fixture = TestBed.createComponent(PanelComponent);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PanelComponent', () => {
  it('Given a title and description, When rendered, Then an h2 and a paragraph show them', async () => {
    const root = await render({ title: 'Nodos', description: 'Orden del árbol' });

    expect(root.querySelector('h2.panel__title')?.textContent?.trim()).toBe('Nodos');
    expect(root.querySelector('p.panel__description')?.textContent?.trim()).toBe('Orden del árbol');
  });

  it('Given no title, When rendered, Then there is no header at all', async () => {
    const root = await render();

    expect(root.querySelector('h2')).toBeNull();
    expect(root.querySelector('.panel__header')).toBeNull();
  });

  it('Given a title without description, When rendered, Then no description paragraph exists', async () => {
    const root = await render({ title: 'Nodos' });

    expect(root.querySelector('.panel__description')).toBeNull();
  });

  it('Given no tone, When rendered, Then it uses the default surface', async () => {
    const root = await render();

    expect(root.querySelector('.panel')?.className).toBe('panel');
  });

  it.each(['subtle', 'warning', 'danger'] as const)(
    'Given tone %s, When rendered, Then the panel has its modifier class',
    async (tone) => {
      const root = await render({ tone });

      expect(root.querySelector('.panel')?.classList.contains(`panel--${tone}`)).toBe(true);
    },
  );

  it('Given projected actions, body and footer, When rendered, Then each lands in its slot', async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('.panel__actions .probe-actions')).not.toBeNull();
    expect(root.querySelector('.panel__body .probe-body')).not.toBeNull();
    expect(root.querySelector('.panel__footer .probe-footer')).not.toBeNull();
  });
});
