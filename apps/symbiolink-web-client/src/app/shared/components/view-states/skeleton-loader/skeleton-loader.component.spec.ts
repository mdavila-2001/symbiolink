import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SkeletonLoaderComponent } from './skeleton-loader.component';

describe('SkeletonLoaderComponent', () => {
  async function renderComponent(inputs: {
    rows?: number;
    ariaLabel?: string;
  } = {}): Promise<{
    element: HTMLElement;
    fixture: ComponentFixture<SkeletonLoaderComponent>;
  }> {
    await TestBed.configureTestingModule({
      imports: [SkeletonLoaderComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(SkeletonLoaderComponent);
    if (inputs.rows !== undefined) {
      fixture.componentRef.setInput('rows', inputs.rows);
    }
    if (inputs.ariaLabel !== undefined) {
      fixture.componentRef.setInput('ariaLabel', inputs.ariaLabel);
    }
    fixture.detectChanges();

    return { element: fixture.nativeElement as HTMLElement, fixture };
  }

  it('Given default inputs, When rendered, Then renders 3 skeleton rows and default aria-label', async () => {
    const { element } = await renderComponent();

    const rows = element.querySelectorAll('.skeleton-row');
    expect(rows).toHaveLength(3);

    const sectionEl = element.querySelector('section');
    expect(sectionEl?.getAttribute('aria-label')).toBe('Cargando vista del estudio');
    expect(sectionEl?.getAttribute('aria-busy')).toBe('true');
    expect(sectionEl?.getAttribute('role')).toBe('status');
  });

  it('Given custom row count and custom ariaLabel, When rendered, Then reflects inputs correctly', async () => {
    const { element } = await renderComponent({
      rows: 5,
      ariaLabel: 'Cargando perfil público',
    });

    const rows = element.querySelectorAll('.skeleton-row');
    expect(rows).toHaveLength(5);

    const sectionEl = element.querySelector('section');
    expect(sectionEl?.getAttribute('aria-label')).toBe('Cargando perfil público');
    expect(element.querySelector('.sl-panel-title')?.textContent?.trim()).toBe('Cargando perfil público');
  });
});
