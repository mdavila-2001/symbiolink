import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ViewState } from '../../../../core/models/view-state.model';
import { ViewStateInspectorComponent } from './view-state-inspector.component';

async function render(current: ViewState) {
  await TestBed.configureTestingModule({
    imports: [ViewStateInspectorComponent],
  }).compileComponents();
  const fixture = TestBed.createComponent(ViewStateInspectorComponent);
  fixture.componentRef.setInput('current', current);
  const emitted: ViewState[] = [];
  fixture.componentInstance.viewStateSelected.subscribe((state) => emitted.push(state));
  fixture.detectChanges();
  return { root: fixture.nativeElement as HTMLElement, emitted };
}

describe('ViewStateInspectorComponent', () => {
  it('Given current LOADED, When rendered, Then five chips exist and only LOADED is pressed', async () => {
    const { root } = await render('LOADED');
    const buttons = Array.from(root.querySelectorAll('button'));
    const pressed = buttons.filter((button) => button.getAttribute('aria-pressed') === 'true');

    expect(buttons).toHaveLength(5);
    expect(pressed.map((button) => button.textContent?.trim())).toEqual(['LOADED']);
  });

  it('Given the ERROR chip, When clicked, Then viewStateSelected emits "ERROR"', async () => {
    const { root, emitted } = await render('LOADED');
    const errorChip = Array.from(root.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'ERROR',
    );
    errorChip?.click();

    expect(emitted).toEqual(['ERROR']);
  });

  it('Given the fieldset, When rendered, Then its legend names the inspector', async () => {
    const { root } = await render('LOADED');

    expect(root.querySelector('fieldset legend')?.textContent?.trim()).toBe(
      'Inspector de 5 estados',
    );
  });
});
