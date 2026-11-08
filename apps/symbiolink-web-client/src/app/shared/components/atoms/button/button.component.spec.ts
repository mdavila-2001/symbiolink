import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ControlSize, InteractiveState } from '../atoms.model';
import { ButtonComponent, ButtonVariant } from './button.component';

@Component({
  selector: 'app-button-host',
  standalone: true,
  imports: [ButtonComponent],
  template: `
    <app-button
      [variant]="variant()"
      [size]="size()"
      [state]="state()"
      [type]="type()"
      [ariaLabel]="ariaLabel()"
      [ariaPressed]="ariaPressed()"
      (pressed)="presses = presses + 1"
      >Guardar</app-button
    >
  `,
})
class HostComponent {
  readonly variant = signal<ButtonVariant>('primary');
  readonly size = signal<ControlSize>('md');
  readonly state = signal<InteractiveState>('idle');
  readonly type = signal<'button' | 'submit'>('button');
  readonly ariaLabel = signal<string>('');
  readonly ariaPressed = signal<boolean | undefined>(undefined);
  presses = 0;
}

interface Rendered {
  readonly fixture: ComponentFixture<HostComponent>;
  readonly host: HostComponent;
  readonly root: HTMLElement;
  readonly button: HTMLButtonElement;
}

async function render(): Promise<Rendered> {
  await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
  const fixture = TestBed.createComponent(HostComponent);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const button = root.querySelector('button');
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error('app-button did not render a <button>');
  }
  return { fixture, host: fixture.componentInstance, root, button };
}

describe('ButtonComponent', () => {
  it('Given state idle, When clicked, Then pressed emits once', async () => {
    const { host, button } = await render();

    button.click();

    expect(host.presses).toBe(1);
  });

  it('Given state loading, When clicked, Then pressed does not emit and the click is prevented', async () => {
    const { fixture, host, button } = await render();
    host.state.set('loading');
    fixture.detectChanges();

    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    button.dispatchEvent(event);

    expect(host.presses).toBe(0);
    expect(event.defaultPrevented).toBe(true);
  });

  it('Given state loading, When rendered, Then it is busy, aria-disabled and shows a spinner', async () => {
    const { fixture, host, root, button } = await render();
    host.state.set('loading');
    fixture.detectChanges();

    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(root.querySelector('app-spinner')).not.toBeNull();
    expect(button.disabled).toBe(false);
  });

  it('Given state disabled, When clicked, Then the native button is disabled and nothing emits', async () => {
    const { fixture, host, button } = await render();
    host.state.set('disabled');
    fixture.detectChanges();

    button.click();

    expect(button.disabled).toBe(true);
    expect(host.presses).toBe(0);
  });

  it('Given variant tertiary, When rendered, Then the button has class btn--tertiary', async () => {
    const { fixture, host, button } = await render();
    host.variant.set('tertiary');
    fixture.detectChanges();

    expect(button.classList.contains('btn--tertiary')).toBe(true);
  });

  it('Given size sm, When rendered, Then the button has class btn--sm', async () => {
    const { fixture, host, button } = await render();
    host.size.set('sm');
    fixture.detectChanges();

    expect(button.classList.contains('btn--sm')).toBe(true);
  });

  it('Given type submit, When rendered, Then the native type is submit', async () => {
    const { fixture, host, button } = await render();
    host.type.set('submit');
    fixture.detectChanges();

    expect(button.type).toBe('submit');
  });

  it('Given projected text, When rendered, Then the label shows it', async () => {
    const { root } = await render();

    expect(root.querySelector('.btn__label')?.textContent).toContain('Guardar');
  });

  it('Given an ariaLabel, When rendered, Then the native button exposes it', async () => {
    const { fixture, host, button } = await render();
    host.ariaLabel.set('Eliminar Mi enlace');
    fixture.detectChanges();

    expect(button.getAttribute('aria-label')).toBe('Eliminar Mi enlace');
  });

  it('Given no ariaLabel, When rendered, Then the attribute is absent', async () => {
    const { button } = await render();

    expect(button.hasAttribute('aria-label')).toBe(false);
  });

  it('Given state idle, When rendered, Then it is neither busy nor aria-disabled', async () => {
    const { button } = await render();

    expect(button.hasAttribute('aria-busy')).toBe(false);
    expect(button.hasAttribute('aria-disabled')).toBe(false);
  });

  it('Given no ariaPressed, When rendered, Then the button has no aria-pressed attribute', async () => {
    const { button } = await render();

    expect(button.hasAttribute('aria-pressed')).toBe(false);
  });

  it.each([
    [true, 'true'],
    [false, 'false'],
  ])(
    'Given ariaPressed %s, When rendered, Then aria-pressed is "%s"',
    async (pressed, expected) => {
      const { fixture, host, button } = await render();
      host.ariaPressed.set(pressed);
      fixture.detectChanges();

      expect(button.getAttribute('aria-pressed')).toBe(expected);
    },
  );
});
