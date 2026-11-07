import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TabItem } from '../atoms.model';
import { nextEnabledId, TabListComponent } from './tab-list.component';

const TABS: readonly TabItem[] = [
  { id: 'links', label: 'Enlaces' },
  { id: 'themes', label: 'Temas' },
  { id: 'stats', label: 'Métricas' },
];

@Component({
  selector: 'app-tab-list-host',
  standalone: true,
  imports: [TabListComponent],
  template: `
    <app-tab-list
      [tabs]="tabs()"
      [activeId]="activeId()"
      ariaLabel="Secciones"
      (tabSelected)="selected.push($event)"
    />
  `,
})
class HostComponent {
  readonly tabs = signal<readonly TabItem[]>(TABS);
  readonly activeId = signal('links');
  readonly selected: string[] = [];
}

interface Rendered {
  readonly fixture: ComponentFixture<HostComponent>;
  readonly host: HostComponent;
  readonly root: HTMLElement;
}

async function render(): Promise<Rendered> {
  await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  return { fixture, host: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
}

function press(root: HTMLElement, key: string): void {
  root
    .querySelector('[role="tablist"]')
    ?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

describe('TabListComponent', () => {
  it('Given activeId "themes", When rendered, Then only that tab is selected and tabbable', async () => {
    const { fixture, host, root } = await render();
    host.activeId.set('themes');
    fixture.detectChanges();

    const tabs = Array.from(root.querySelectorAll('[role="tab"]'));
    expect(tabs.map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'false',
      'true',
      'false',
    ]);
    expect(tabs.map((tab) => tab.getAttribute('tabindex'))).toEqual(['-1', '0', '-1']);
  });

  it('Given a click on a tab, When handled, Then tabSelected emits its id', async () => {
    const { host, root } = await render();

    root.querySelectorAll<HTMLButtonElement>('[role="tab"]')[2].click();

    expect(host.selected).toEqual(['stats']);
  });

  it('Given a disabled tab, When clicked, Then nothing emits', async () => {
    const { fixture, host, root } = await render();
    host.tabs.set([TABS[0], { ...TABS[1], disabled: true }, TABS[2]]);
    fixture.detectChanges();

    root.querySelectorAll<HTMLButtonElement>('[role="tab"]')[1].click();

    expect(host.selected).toEqual([]);
  });

  it('Given activeId "links", When ArrowRight is pressed, Then the next tab is selected and focused', async () => {
    const { host, root } = await render();

    press(root, 'ArrowRight');

    expect(host.selected).toEqual(['themes']);
    expect(document.activeElement).toBe(root.querySelectorAll('[role="tab"]')[1]);
  });

  it('Given the second tab is disabled, When ArrowRight is pressed, Then it is skipped', async () => {
    const { fixture, host, root } = await render();
    host.tabs.set([TABS[0], { ...TABS[1], disabled: true }, TABS[2]]);
    fixture.detectChanges();

    press(root, 'ArrowRight');

    expect(host.selected).toEqual(['stats']);
  });

  it('Given the last tab is active, When ArrowRight is pressed, Then it wraps to the first', async () => {
    const { fixture, host, root } = await render();
    host.activeId.set('stats');
    fixture.detectChanges();

    press(root, 'ArrowRight');

    expect(host.selected).toEqual(['links']);
  });

  it('Given an active middle tab, When Home and End are pressed, Then first and last are selected', async () => {
    const { fixture, host, root } = await render();
    host.activeId.set('themes');
    fixture.detectChanges();

    press(root, 'Home');
    press(root, 'End');

    expect(host.selected).toEqual(['links', 'stats']);
  });

  it('Given an unrelated key, When pressed, Then nothing is selected', async () => {
    const { host, root } = await render();

    press(root, 'a');

    expect(host.selected).toEqual([]);
  });

  it('Given ariaLabel, When rendered, Then the tablist carries it', async () => {
    const { root } = await render();

    expect(root.querySelector('[role="tablist"]')?.getAttribute('aria-label')).toBe('Secciones');
  });
});

describe('nextEnabledId', () => {
  it('Given a disabled neighbour, When stepping, Then it returns the next enabled id', () => {
    const tabs = [TABS[0], { ...TABS[1], disabled: true }, TABS[2]];

    expect(nextEnabledId(tabs, 'links', 1)).toBe('stats');
    expect(nextEnabledId(tabs, 'links', -1)).toBe('stats');
  });
});
