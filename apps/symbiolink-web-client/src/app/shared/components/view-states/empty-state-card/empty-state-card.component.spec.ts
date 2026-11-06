import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { EmptyStateCardComponent } from './empty-state-card.component';

describe('EmptyStateCardComponent', () => {
  async function renderComponent(inputs: {
    title: string;
    description: string;
    actionLabel: string;
  }): Promise<{ element: HTMLElement; fixture: ComponentFixture<EmptyStateCardComponent> }> {
    await TestBed.configureTestingModule({
      imports: [EmptyStateCardComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(EmptyStateCardComponent);
    fixture.componentRef.setInput('title', inputs.title);
    fixture.componentRef.setInput('description', inputs.description);
    fixture.componentRef.setInput('actionLabel', inputs.actionLabel);
    fixture.detectChanges();

    return { element: fixture.nativeElement as HTMLElement, fixture };
  }

  it('Given required inputs, When rendered, Then renders title, description, and action label', async () => {
    const { element } = await renderComponent({
      title: 'No hay enlaces creados',
      description: 'Crea tu primer enlace para que tus visitantes lo descubran.',
      actionLabel: 'Crear enlace',
    });

    const titleEl = element.querySelector('.sl-panel-title');
    const descEl = element.querySelector('.sl-panel-description');
    const buttonEl = element.querySelector('button.sl-btn');

    expect(titleEl?.textContent?.trim()).toBe('No hay enlaces creados');
    expect(descEl?.textContent?.trim()).toBe('Crea tu primer enlace para que tus visitantes lo descubran.');
    expect(buttonEl?.textContent?.trim()).toBe('Crear enlace');
  });

  it('Given user clicks action button, When clicked, Then emits actionTriggered event', async () => {
    const { element, fixture } = await renderComponent({
      title: 'Colección vacía',
      description: 'No hay elementos disponibles.',
      actionLabel: 'Comenzar',
    });

    let emitted = false;
    fixture.componentInstance.actionTriggered.subscribe(() => {
      emitted = true;
    });

    const buttonEl = element.querySelector('button.sl-btn') as HTMLButtonElement;
    buttonEl.click();

    expect(emitted).toBe(true);
  });
});
