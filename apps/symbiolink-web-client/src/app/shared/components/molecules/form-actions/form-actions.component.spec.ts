import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { FormActionsComponent } from './form-actions.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [FormActionsComponent] }).compileComponents();
  const fixture = TestBed.createComponent(FormActionsComponent);
  fixture.componentRef.setInput('primaryLabel', 'Guardar');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const buttons = Array.from(
    (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
  ) as HTMLButtonElement[];
  return { fixture, buttons };
}

describe('FormActionsComponent', () => {
  it('Given only a primary label, When rendered, Then one submit button is shown', async () => {
    const { buttons } = await render();

    expect(buttons).toHaveLength(1);
    expect(buttons[0].type).toBe('submit');
    expect(buttons[0].textContent?.trim()).toBe('Guardar');
  });

  it('Given a secondary label, When rendered, Then a second non-submit button is shown', async () => {
    const { buttons } = await render({ secondaryLabel: 'Cancelar' });

    expect(buttons).toHaveLength(2);
    expect(buttons[1].type).toBe('button');
    expect(buttons[1].textContent?.trim()).toBe('Cancelar');
  });

  it('Given the secondary button is clicked, When pressed, Then secondaryPressed emits', async () => {
    const { fixture, buttons } = await render({ secondaryLabel: 'Cancelar' });
    let emitted = 0;
    fixture.componentInstance.secondaryPressed.subscribe(() => (emitted += 1));

    buttons[1].click();

    expect(emitted).toBe(1);
  });

  it('Given primaryState disabled, When rendered, Then the submit button is disabled', async () => {
    const { buttons } = await render({ primaryState: 'disabled' });

    expect(buttons[0].disabled).toBe(true);
  });

  it('Given primaryState loading, When rendered, Then the submit button is busy', async () => {
    const { buttons } = await render({ primaryState: 'loading' });

    expect(buttons[0].getAttribute('aria-busy')).toBe('true');
  });
});

