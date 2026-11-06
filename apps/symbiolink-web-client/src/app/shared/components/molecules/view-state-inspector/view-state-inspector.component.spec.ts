import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ViewState } from '../../../../core/models/view-state.model';
import { ViewStateInspectorComponent } from './view-state-inspector.component';

async function render(current: ViewState = 'LOADED') {
  await TestBed.configureTestingModule({ imports: [ViewStateInspectorComponent] }).compileComponents();
  const fixture = TestBed.createComponent(ViewStateInspectorComponent);
  fixture.componentRef.setInput('current', current);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const chips = Array.from(root.querySelectorAll('button.chip__body')) as HTMLButtonElement[];
  return { fixture, root, chips };
}

describe('ViewStateInspectorComponent', () => {
  it('Given the inspector, When rendered, Then one chip per view state is shown in order', async () => {
    const { chips } = await render();

    expect(chips.map((chip) => chip.textContent?.trim())).toEqual([
      'LOADED',
      'LOADING',
      'EMPTY',
      'QUOTA_LOCKED_403',
      'ERROR',
    ]);
  });

  it('Given the current state EMPTY, When rendered, Then only that chip is pressed', async () => {
    const { chips } = await render('EMPTY');

    const pressed = chips.filter((chip) => chip.getAttribute('aria-pressed') === 'true');
    expect(pressed.map((chip) => chip.textContent?.trim())).toEqual(['EMPTY']);
  });

  it('Given a chip, When it is clicked, Then stateSelected emits that state', async () => {
    const { fixture, chips } = await render();
    const emitted: ViewState[] = [];
    fixture.componentInstance.stateSelected.subscribe((state) => emitted.push(state));

    chips[3].click();

    expect(emitted).toEqual(['QUOTA_LOCKED_403']);
  });

  it('Given the inspector, When rendered, Then the chips are grouped under an accessible name', async () => {
    const { root } = await render();

    expect(root.querySelector('fieldset > legend')?.textContent?.trim()).toBe('Inspector de 5 estados');
  });
});
