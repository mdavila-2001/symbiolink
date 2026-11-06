import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SwitchComponent } from './switch.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [SwitchComponent] }).compileComponents();
  const fixture = TestBed.createComponent(SwitchComponent);
  fixture.componentRef.setInput('fieldId', 'public');
  fixture.componentRef.setInput('label', 'Perfil público');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const button = root.querySelector('button');
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error('app-switch did not render a <button>');
  }
  let toggles = 0;
  fixture.componentInstance.toggleRequested.subscribe(() => (toggles += 1));
  return { root, button, toggles: () => toggles };
}

describe('SwitchComponent', () => {
  it('Given checked true, When rendered, Then the switch has aria-checked=true', async () => {
    const { button } = await render({ checked: true });

    expect(button.getAttribute('role')).toBe('switch');
    expect(button.getAttribute('aria-checked')).toBe('true');
  });

  it('Given state idle, When clicked, Then toggleRequested emits once', async () => {
    const { button, toggles } = await render();

    button.click();

    expect(toggles()).toBe(1);
  });

  it('Given state loading, When clicked, Then nothing emits, it is busy and a spinner shows', async () => {
    const { root, button, toggles } = await render({ state: 'loading' });

    button.click();

    expect(toggles()).toBe(0);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(root.querySelector('app-spinner')).not.toBeNull();
  });

  it('Given state disabled, When clicked, Then the button is disabled and nothing emits', async () => {
    const { button, toggles } = await render({ state: 'disabled' });

    button.click();

    expect(button.disabled).toBe(true);
    expect(toggles()).toBe(0);
  });

  it('Given a label, When rendered, Then a label for the switch reads it', async () => {
    const { root, button } = await render();

    const label = root.querySelector('label');
    expect(button.id).toBe('public');
    expect(label?.getAttribute('for')).toBe('public');
    expect(label?.textContent).toContain('Perfil público');
  });

  it('Given state loading, When rendered, Then the spinner is outside the label', async () => {
    const { root } = await render({ state: 'loading' });

    expect(root.querySelector('label app-spinner')).toBeNull();
  });
});
