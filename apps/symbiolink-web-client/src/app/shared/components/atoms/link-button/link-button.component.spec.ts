import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { LinkButtonComponent } from './link-button.component';

@Component({
  selector: 'app-link-button-host',
  standalone: true,
  imports: [LinkButtonComponent],
  template: `<app-link-button routerLink="/auth">Ir al estudio</app-link-button>`,
})
class HostComponent {}

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({
    imports: [LinkButtonComponent],
    providers: [provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(LinkButtonComponent);
  fixture.componentRef.setInput('routerLink', '/dashboard');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const anchor = root.querySelector('a');
  if (!(anchor instanceof HTMLAnchorElement)) {
    throw new Error('app-link-button did not render an <a>');
  }
  return { fixture, root, anchor };
}

describe('LinkButtonComponent', () => {
  it('Given a route, When rendered, Then a real anchor points to it', async () => {
    const { anchor, root } = await render();

    expect(anchor.getAttribute('href')).toBe('/dashboard');
    expect(root.querySelector('button')).toBeNull();
  });

  it('Given the defaults, When rendered, Then it looks like a secondary medium button', async () => {
    const { anchor } = await render();

    expect(anchor.classList.contains('btn--secondary')).toBe(true);
    expect(anchor.classList.contains('btn--md')).toBe(true);
  });

  it('Given variant primary and size sm, When rendered, Then the classes follow', async () => {
    const { anchor } = await render({ variant: 'primary', size: 'sm' });

    expect(anchor.classList.contains('btn--primary')).toBe(true);
    expect(anchor.classList.contains('btn--sm')).toBe(true);
  });

  it('Given layout block, When rendered, Then the host exposes it for stretching', async () => {
    const { fixture } = await render({ layout: 'block' });

    expect((fixture.nativeElement as HTMLElement).getAttribute('data-layout')).toBe('block');
  });

  it('Given an ariaLabel, When rendered, Then the anchor exposes it', async () => {
    const { anchor } = await render({ ariaLabel: 'Abrir el estudio' });

    expect(anchor.getAttribute('aria-label')).toBe('Abrir el estudio');
  });

  it('Given no ariaLabel, When rendered, Then the attribute is absent', async () => {
    const { anchor } = await render();

    expect(anchor.hasAttribute('aria-label')).toBe(false);
  });

  it('Given projected text, When rendered inside a host, Then the label shows it', async () => {
    await TestBed.configureTestingModule({
      imports: [HostComponent],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();

    const label = (fixture.nativeElement as HTMLElement).querySelector('.btn__label');
    expect(label?.textContent).toContain('Ir al estudio');
  });
});
