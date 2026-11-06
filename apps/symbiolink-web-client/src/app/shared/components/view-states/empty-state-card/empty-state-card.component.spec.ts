import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EmptyStateCardComponent } from './empty-state-card.component';

async function render() {
  await TestBed.configureTestingModule({ imports: [EmptyStateCardComponent] }).compileComponents();
  const fixture = TestBed.createComponent(EmptyStateCardComponent);
  fixture.componentRef.setInput('title', 'No hay enlaces creados');
  fixture.componentRef.setInput('description', 'Crea tu primer enlace para que tus visitantes lo descubran.');
  fixture.componentRef.setInput('actionLabel', 'Crear enlace');
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  return { fixture, root, button: root.querySelector('button') as HTMLButtonElement };
}

describe('EmptyStateCardComponent', () => {
  it('Given the required inputs, When rendered, Then the title, description and action are shown', async () => {
    const { root, button } = await render();

    expect(root.querySelector('h2')?.textContent?.trim()).toBe('No hay enlaces creados');
    expect(root.textContent).toContain('Crea tu primer enlace para que tus visitantes lo descubran.');
    expect(button.textContent?.trim()).toBe('Crear enlace');
  });

  it('Given the card, When rendered, Then it has no eyebrow chip above the title', async () => {
    const { root } = await render();

    expect(root.querySelector('app-chip')).toBeNull();
  });

  it('Given the action button, When clicked, Then actionTriggered emits once', async () => {
    const { fixture, button } = await render();
    let emitted = 0;
    fixture.componentInstance.actionTriggered.subscribe(() => (emitted += 1));

    button.click();

    expect(emitted).toBe(1);
  });
});
