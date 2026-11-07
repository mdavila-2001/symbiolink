import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PanelComponent, PanelTone } from './panel.component';

@Component({
  selector: 'app-panel-host',
  standalone: true,
  imports: [PanelComponent],
  template: `
    <app-panel [title]="title()" [description]="description()" [tone]="tone()">
      <span slot="actions" data-test="actions">Acción</span>
      <p data-test="body">Cuerpo</p>
      <span slot="footer" data-test="footer">Pie</span>
    </app-panel>
  `,
})
class HostComponent {
  readonly title = signal('Título');
  readonly description = signal('Descripción');
  readonly tone = signal<PanelTone>('default');
}

@Component({
  selector: 'app-panel-bare-host',
  standalone: true,
  imports: [PanelComponent],
  template: `<app-panel><p data-test="body">Cuerpo</p></app-panel>`,
})
class BareHostComponent {}

async function renderHost() {
  await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  return { fixture, root: fixture.nativeElement as HTMLElement };
}

async function renderBare(): Promise<HTMLElement> {
  await TestBed.configureTestingModule({ imports: [BareHostComponent] }).compileComponents();
  const fixture = TestBed.createComponent(BareHostComponent);
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('PanelComponent', () => {
  it('Given a title and description, When rendered, Then an h2 and a paragraph show them', async () => {
    const { root } = await renderHost();

    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Título');
    expect(root.querySelector('.panel__description')?.textContent?.trim()).toBe('Descripción');
  });

  it('Given no title, When rendered, Then no header exists and the body still projects', async () => {
    const root = await renderBare();

    expect(root.querySelector('.panel__header')).toBeNull();
    expect(root.querySelector('.panel__body [data-test="body"]')).not.toBeNull();
  });

  it('Given tone danger, When rendered, Then the section has class panel--danger', async () => {
    const { fixture, root } = await renderHost();
    fixture.componentInstance.tone.set('danger');
    fixture.detectChanges();

    expect(root.querySelector('section')?.classList.contains('panel--danger')).toBe(true);
  });

  it('Given content marked slot=actions, When rendered, Then it is projected inside the header actions', async () => {
    const { root } = await renderHost();

    expect(
      root.querySelector('.panel__header .panel__actions [data-test="actions"]'),
    ).not.toBeNull();
  });

  it('Given content marked slot=footer, When rendered, Then it is projected after the body', async () => {
    const { root } = await renderHost();
    const footer = root.querySelector('.panel__footer');

    expect(footer?.querySelector('[data-test="footer"]')).not.toBeNull();
    expect(root.querySelector('.panel__body')?.nextElementSibling).toBe(footer);
  });

  it('Given no footer content, When rendered, Then the footer container is empty', async () => {
    const root = await renderBare();

    expect(root.querySelector('.panel__footer')?.children).toHaveLength(0);
  });
});
