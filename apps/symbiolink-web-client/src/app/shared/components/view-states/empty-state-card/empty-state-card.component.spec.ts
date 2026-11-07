import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EmptyStateCardComponent } from './empty-state-card.component';

async function render() {
  await TestBed.configureTestingModule({ imports: [EmptyStateCardComponent] }).compileComponents();
  const fixture = TestBed.createComponent(EmptyStateCardComponent);
  fixture.componentRef.setInput('title', 'Sin enlaces');
  fixture.componentRef.setInput('description', 'Agrega tu primer enlace.');
  fixture.componentRef.setInput('actionLabel', 'Restaurar');
  const triggered: true[] = [];
  fixture.componentInstance.actionTriggered.subscribe(() => triggered.push(true));
  fixture.detectChanges();
  return { root: fixture.nativeElement as HTMLElement, triggered };
}

describe('EmptyStateCardComponent', () => {
  it('Given its inputs, When rendered, Then title, description, badge and action show', async () => {
    const { root } = await render();

    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Sin enlaces');
    expect(root.querySelector('.panel__description')?.textContent?.trim()).toBe(
      'Agrega tu primer enlace.',
    );
    expect(root.querySelector('app-badge')?.textContent?.trim()).toBe('Colección vacía');
    expect(root.querySelector('button')?.textContent?.trim()).toBe('Restaurar');
  });

  it('Given the button, When pressed, Then actionTriggered emits', async () => {
    const { root, triggered } = await render();
    root.querySelector('button')?.click();

    expect(triggered).toHaveLength(1);
  });

  it('Given the card, When rendered, Then the panel is subtle', async () => {
    const { root } = await render();

    expect(root.querySelector('.panel--subtle')).not.toBeNull();
  });
});
