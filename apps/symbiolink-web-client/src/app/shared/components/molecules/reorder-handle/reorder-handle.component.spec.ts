import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ReorderHandleComponent } from './reorder-handle.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [ReorderHandleComponent] }).compileComponents();
  const fixture = TestBed.createComponent(ReorderHandleComponent);
  fixture.componentRef.setInput('itemLabel', 'Mi enlace');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const [up, down] = Array.from(
    (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
  ) as HTMLButtonElement[];
  return { fixture, up, down };
}

describe('ReorderHandleComponent', () => {
  it('Given an item label, When rendered, Then each button names the item', async () => {
    const { up, down } = await render();

    expect(up.getAttribute('aria-label')).toBe('Subir posición de Mi enlace');
    expect(down.getAttribute('aria-label')).toBe('Bajar posición de Mi enlace');
  });

  it('Given an item label, When rendered, Then the buttons sit in a fieldset named by its legend', async () => {
    const { fixture } = await render();
    const root = fixture.nativeElement as HTMLElement;

    expect(root.querySelector('fieldset > legend.sl-visually-hidden')?.textContent?.trim()).toBe('Reordenar Mi enlace');
    expect(root.querySelector('[role="group"]')).toBeNull();
  });

  it('Given the first item, When rendered, Then "Subir" is disabled and "Bajar" is not', async () => {
    const { up, down } = await render({ isFirst: true });

    expect(up.disabled).toBe(true);
    expect(down.disabled).toBe(false);
  });

  it('Given the last item, When rendered, Then "Bajar" is disabled and "Subir" is not', async () => {
    const { up, down } = await render({ isLast: true });

    expect(down.disabled).toBe(true);
    expect(up.disabled).toBe(false);
  });

  it('Given the only item, When rendered, Then both buttons are disabled', async () => {
    const { up, down } = await render({ isFirst: true, isLast: true });

    expect(up.disabled).toBe(true);
    expect(down.disabled).toBe(true);
  });

  it('Given the buttons are clicked, When pressed, Then moveUp and moveDown emit once each', async () => {
    const { fixture, up, down } = await render();
    const events: string[] = [];
    fixture.componentInstance.moveUp.subscribe(() => events.push('up'));
    fixture.componentInstance.moveDown.subscribe(() => events.push('down'));

    up.click();
    down.click();

    expect(events).toEqual(['up', 'down']);
  });

  it('Given the first item, When "Subir" is clicked, Then nothing is emitted', async () => {
    const { fixture, up } = await render({ isFirst: true });
    let emitted = 0;
    fixture.componentInstance.moveUp.subscribe(() => (emitted += 1));

    up.click();

    expect(emitted).toBe(0);
  });
});

