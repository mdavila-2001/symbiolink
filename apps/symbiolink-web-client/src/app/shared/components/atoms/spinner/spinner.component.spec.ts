import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SpinnerComponent } from './spinner.component';

describe('SpinnerComponent', () => {
  async function render(inputs: Record<string, unknown> = {}): Promise<HTMLElement> {
    await TestBed.configureTestingModule({ imports: [SpinnerComponent] }).compileComponents();
    const fixture: ComponentFixture<SpinnerComponent> = TestBed.createComponent(SpinnerComponent);
    for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value);
    }
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('Given default inputs, When rendered, Then the root is an <output> (implicit status) labelled "Cargando"', async () => {
    const root = (await render()).querySelector('.spinner');

    expect(root?.tagName).toBe('OUTPUT');
    expect(root?.getAttribute('aria-label')).toBe('Cargando');
  });

  it('Given label "Guardando", When rendered, Then aria-label is "Guardando"', async () => {
    const root = (await render({ label: 'Guardando' })).querySelector('.spinner');

    expect(root?.getAttribute('aria-label')).toBe('Guardando');
  });

  it('Given size "xs", When rendered, Then the root has class spinner--xs', async () => {
    const root = (await render({ size: 'xs' })).querySelector('.spinner');

    expect(root?.classList.contains('spinner--xs')).toBe(true);
  });

  it('Given any size, When rendered, Then three decorative dots exist', async () => {
    const dots = (await render()).querySelectorAll('.spinner__dot[aria-hidden="true"]');

    expect(dots).toHaveLength(3);
  });
});
