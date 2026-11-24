import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { PageHeaderComponent } from './page-header.component';

@Component({
  selector: 'app-page-header-host',
  standalone: true,
  imports: [PageHeaderComponent],
  template: `
    <app-page-header [title]="title()" [subtitle]="subtitle()">
      <a href="/uno" data-test="action">Uno</a>
      <a href="/dos" data-test="action">Dos</a>
    </app-page-header>
  `,
})
class HostComponent {
  readonly title = signal('Estudio');
  readonly subtitle = signal('Gestiona tu presencia');
}

async function render() {
  await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  return { fixture, root: fixture.nativeElement as HTMLElement };
}

describe('PageHeaderComponent', () => {
  it('Given a title, When rendered, Then it is the h1', async () => {
    const { root } = await render();

    expect(root.querySelector('h1')?.textContent?.trim()).toBe('Estudio');
  });

  it('Given no subtitle, When rendered, Then no paragraph renders', async () => {
    const { fixture, root } = await render();
    fixture.componentInstance.subtitle.set('');
    fixture.detectChanges();

    expect(root.querySelector('p')).toBeNull();
  });

  it('Given projected links, When rendered, Then they sit inside the actions area', async () => {
    const { root } = await render();

    expect(root.querySelectorAll('.page-header__actions [data-test="action"]')).toHaveLength(2);
  });

  it('Given the component, When rendered, Then exactly one h1 exists', async () => {
    const { root } = await render();

    expect(root.querySelectorAll('h1')).toHaveLength(1);
  });
});
