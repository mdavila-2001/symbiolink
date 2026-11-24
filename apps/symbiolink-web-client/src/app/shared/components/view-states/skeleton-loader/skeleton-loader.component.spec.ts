import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SkeletonLoaderComponent } from './skeleton-loader.component';

async function render(inputs: Record<string, unknown> = {}): Promise<HTMLElement> {
  await TestBed.configureTestingModule({ imports: [SkeletonLoaderComponent] }).compileComponents();
  const fixture = TestBed.createComponent(SkeletonLoaderComponent);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('SkeletonLoaderComponent', () => {
  it('Given rows 4, When rendered, Then four aria-hidden skeleton rows exist', async () => {
    const root = await render({ rows: 4 });
    const rows = root.querySelectorAll('.skeleton-row');

    expect(rows).toHaveLength(4);
    expect(rows[0].getAttribute('aria-hidden')).toBe('true');
  });

  it('Given a title, When rendered, Then it is the h2 and the host aria-label', async () => {
    const root = await render({ title: 'Verificando sesión' });

    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Verificando sesión');
    expect(root.getAttribute('aria-label')).toBe('Verificando sesión');
  });

  it('Given the host, When rendered, Then it is a busy status region', async () => {
    const root = await render();

    expect(root.getAttribute('role')).toBe('status');
    expect(root.getAttribute('aria-busy')).toBe('true');
  });
});
