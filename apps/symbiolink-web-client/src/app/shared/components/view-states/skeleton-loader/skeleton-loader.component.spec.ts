import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SkeletonLoaderComponent } from './skeleton-loader.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [SkeletonLoaderComponent] }).compileComponents();
  const fixture = TestBed.createComponent(SkeletonLoaderComponent);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('SkeletonLoaderComponent', () => {
  it('Given the defaults, When rendered, Then three placeholder rows show under the default title', async () => {
    const root = await render();

    expect(root.querySelectorAll('.skeleton-row')).toHaveLength(3);
    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Cargando vista del estudio');
  });

  it('Given a row count and a title, When rendered, Then both are reflected', async () => {
    const root = await render({ rows: 5, title: 'Cargando perfil público' });

    expect(root.querySelectorAll('.skeleton-row')).toHaveLength(5);
    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Cargando perfil público');
  });

  it('Given the host, When rendered, Then it is a busy status region named by the title', async () => {
    const root = await render({ title: 'Cargando perfil público' });

    expect(root.getAttribute('role')).toBe('status');
    expect(root.getAttribute('aria-busy')).toBe('true');
    expect(root.getAttribute('aria-label')).toBe('Cargando perfil público');
  });

  it('Given the loading state, When rendered, Then rows replace spinners and are hidden from assistive technology', async () => {
    const root = await render();

    expect(root.querySelector('app-spinner')).toBeNull();
    expect(root.querySelector('.skeleton-row')?.getAttribute('aria-hidden')).toBe('true');
  });
});
