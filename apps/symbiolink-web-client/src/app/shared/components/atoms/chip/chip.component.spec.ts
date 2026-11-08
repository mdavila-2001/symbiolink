import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { InteractiveState, Tone } from '../atoms.model';
import { ChipComponent } from './chip.component';

@Component({
  selector: 'app-chip-host',
  standalone: true,
  imports: [ChipComponent],
  template: `
    <app-chip
      label="Diseño"
      [tone]="tone()"
      [state]="state()"
      [selectable]="selectable()"
      [selected]="selected()"
      [removable]="removable()"
      removeLabel="Quitar etiqueta"
      (toggleRequested)="toggles = toggles + 1"
      (removeRequested)="removals = removals + 1"
    />
  `,
})
class HostComponent {
  readonly tone = signal<Tone>('neutral');
  readonly state = signal<InteractiveState>('idle');
  readonly selectable = signal(false);
  readonly selected = signal(false);
  readonly removable = signal(false);
  toggles = 0;
  removals = 0;
}

interface Rendered {
  readonly fixture: ComponentFixture<HostComponent>;
  readonly host: HostComponent;
  readonly root: HTMLElement;
}

async function render(): Promise<Rendered> {
  await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  return { fixture, host: fixture.componentInstance, root: fixture.nativeElement as HTMLElement };
}

describe('ChipComponent', () => {
  it('Given tone success, When rendered, Then the chip has class chip--success', async () => {
    const { fixture, host, root } = await render();
    host.tone.set('success');
    fixture.detectChanges();

    expect(root.querySelector('.chip')?.classList.contains('chip--success')).toBe(true);
  });

  it('Given selectable false, When rendered, Then the body is a span without aria-pressed', async () => {
    const { root } = await render();

    const chip = root.querySelector('.chip__body');
    expect(chip?.tagName).toBe('SPAN');
    expect(chip?.hasAttribute('aria-pressed')).toBe(false);
  });

  it('Given selectable and selected, When rendered, Then it is a button with aria-pressed=true', async () => {
    const { fixture, host, root } = await render();
    host.selectable.set(true);
    host.selected.set(true);
    fixture.detectChanges();

    const chip = root.querySelector('.chip__body');
    expect(chip?.tagName).toBe('BUTTON');
    expect(chip?.getAttribute('aria-pressed')).toBe('true');
  });

  it('Given selectable and idle, When clicked, Then toggleRequested emits once', async () => {
    const { fixture, host, root } = await render();
    host.selectable.set(true);
    fixture.detectChanges();

    root.querySelector<HTMLButtonElement>('button.chip__body')?.click();

    expect(host.toggles).toBe(1);
  });

  it('Given selectable and loading, When clicked, Then nothing emits and a spinner shows', async () => {
    const { fixture, host, root } = await render();
    host.selectable.set(true);
    host.state.set('loading');
    fixture.detectChanges();

    root.querySelector<HTMLButtonElement>('button.chip__body')?.click();

    expect(host.toggles).toBe(0);
    expect(root.querySelector('button.chip__body')?.getAttribute('aria-busy')).toBe('true');
    expect(root.querySelector('app-spinner')).not.toBeNull();
  });

  it('Given selectable and disabled, When clicked, Then the button is disabled and nothing emits', async () => {
    const { fixture, host, root } = await render();
    host.selectable.set(true);
    host.state.set('disabled');
    fixture.detectChanges();

    const button = root.querySelector<HTMLButtonElement>('button.chip__body');
    button?.click();

    expect(button?.disabled).toBe(true);
    expect(host.toggles).toBe(0);
  });

  it('Given removable, When the remove button is clicked, Then only removeRequested emits', async () => {
    const { fixture, host, root } = await render();
    host.removable.set(true);
    host.selectable.set(true);
    fixture.detectChanges();

    root.querySelector<HTMLButtonElement>('.chip__remove')?.click();

    expect(host.removals).toBe(1);
    expect(host.toggles).toBe(0);
  });

  it('Given removeLabel, When rendered, Then the remove button uses it as aria-label', async () => {
    const { fixture, host, root } = await render();
    host.removable.set(true);
    fixture.detectChanges();

    expect(root.querySelector('.chip__remove')?.getAttribute('aria-label')).toBe('Quitar etiqueta');
  });
});
