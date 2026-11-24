import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { DatePickerDialogComponent } from './date-picker-dialog.component';

const TODAY = '2026-11-06';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({
    imports: [DatePickerDialogComponent],
  }).compileComponents();
  const fixture = TestBed.createComponent(DatePickerDialogComponent);
  fixture.componentRef.setInput('today', TODAY);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const events = { selected: [] as string[], dismissed: 0 };
  fixture.componentInstance.dateSelected.subscribe((iso) => events.selected.push(iso));
  fixture.componentInstance.dismissed.subscribe(() => (events.dismissed += 1));
  const open = (): void => {
    fixture.componentInstance.open();
    fixture.detectChanges();
  };
  const dialog = root.querySelector('dialog') as HTMLDialogElement;
  const day = (iso: string): HTMLButtonElement =>
    root.querySelector(`button[data-iso="${iso}"]`) as HTMLButtonElement;
  const month = (): HTMLSelectElement => root.querySelector('.picker__month') as HTMLSelectElement;
  const year = (): HTMLSelectElement => root.querySelector('.picker__year') as HTMLSelectElement;
  const press = (key: string): void => {
    root
      .querySelector('.day[tabindex="0"]')
      ?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };
  return { fixture, root, events, open, dialog, day, month, year, press };
}

describe('DatePickerDialogComponent', () => {
  it('Given a value, When opened, Then the dialog is open on that month and year', async () => {
    const { open, dialog, month, year } = await render({ value: '1990-07-15' });

    open();

    expect(dialog.hasAttribute('open')).toBe(true);
    expect(month().value).toBe('6');
    expect(year().value).toBe('1990');
  });

  it('Given no value, When opened, Then it shows the month of today and Sunday is the first header', async () => {
    const { open, root, month } = await render();

    open();

    expect(month().value).toBe('10');
    expect(root.querySelector('thead th')?.textContent?.trim()).toBe('dom');
  });

  it('Given November 2026, When rendered, Then the first cell is Sunday 2026-11-01 under the "dom" header', async () => {
    const { open, root } = await render();

    open();

    const firstCell = root.querySelector('tbody tr td button');
    expect(firstCell?.getAttribute('data-iso')).toBe('2026-11-01');
  });

  it('Given today 2026-11-06, When rendered, Then later days are disabled and today is marked', async () => {
    const { open, day } = await render();

    open();

    expect(day('2026-11-07').disabled).toBe(true);
    expect(day('2026-11-06').disabled).toBe(false);
    expect(day('2026-11-06').getAttribute('aria-current')).toBe('date');
  });

  it('Given an open dialog, When a day is clicked, Then dateSelected emits it and the dialog closes', async () => {
    const { open, dialog, day, events } = await render();
    open();

    day('2026-11-03').click();

    expect(events.selected).toEqual(['2026-11-03']);
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('Given focus on 2026-11-05, When ArrowRight is pressed, Then 2026-11-06 becomes the tabbable day', async () => {
    const { open, day, press } = await render({ value: '2026-11-05' });
    open();

    press('ArrowRight');

    expect(day('2026-11-06').getAttribute('tabindex')).toBe('0');
    expect(day('2026-11-05').getAttribute('tabindex')).toBe('-1');
  });

  it('Given focus on 2026-11-01, When ArrowLeft is pressed, Then the grid moves to October on 2026-10-31', async () => {
    const { open, day, press, month } = await render({ value: '2026-11-01' });
    open();

    press('ArrowLeft');

    expect(month().value).toBe('9');
    expect(day('2026-10-31').getAttribute('tabindex')).toBe('0');
  });

  it('Given focus on a Wednesday, When Home and End are pressed, Then focus goes to Sunday and Saturday', async () => {
    const { open, day, press } = await render({ value: '2026-11-04' });
    open();

    press('Home');
    expect(day('2026-11-01').getAttribute('tabindex')).toBe('0');
    press('End');
    expect(day('2026-11-06').getAttribute('tabindex')).toBe('0');
  });

  it('Given focus on a day, When Tab is pressed, Then the focused day does not change', async () => {
    const { open, day, press } = await render({ value: '2026-11-05' });
    open();

    press('Tab');

    expect(day('2026-11-05').getAttribute('tabindex')).toBe('0');
  });

  it('Given the year select, When it changes to 1988, Then the same month of 1988 is shown', async () => {
    const { open, year, day, fixture } = await render();
    open();

    year().value = '1988';
    year().dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(day('1988-11-15')).not.toBeNull();
  });

  it('Given today 2026, When rendered, Then the year select lists 121 years from 2026 down to 1906', async () => {
    const { open, year } = await render();
    open();

    const values = Array.from(year().options).map((option) => option.value);
    expect(values).toHaveLength(121);
    expect(values[0]).toBe('2026');
    expect(values[120]).toBe('1906');
  });

  it('Given the header, When rendered, Then month and year selects are named by visible labels', async () => {
    const { root, month, year } = await render();

    expect(month().labels[0]?.textContent).toContain('Mes');
    expect(year().labels[0]?.textContent).toContain('Año');
    expect(month().hasAttribute('aria-label')).toBe(false);
    expect(year().hasAttribute('aria-label')).toBe(false);
    expect(root.querySelector('[role="grid"]')).toBeNull();
  });

  it('Given a selected date, When rendered, Then only that day is exposed as pressed', async () => {
    const { open, root, day } = await render({ value: '1990-07-15' });
    open();

    expect(day('1990-07-15').getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelectorAll('.day[aria-pressed="true"]')).toHaveLength(1);
  });

  it('Given an open dialog, When Cancel is clicked, Then dismissed emits and it closes', async () => {
    const { open, root, dialog, events } = await render();
    open();

    root.querySelector<HTMLButtonElement>('.picker__footer button')?.click();

    expect(events.dismissed).toBe(1);
    expect(dialog.hasAttribute('open')).toBe(false);
  });

  it('Given an open dialog, When the backdrop is clicked, Then it is dismissed', async () => {
    const { open, dialog, events } = await render();
    open();
    expect(dialog.getAttribute('closedby')).toBe('any');
    dialog.getBoundingClientRect = () =>
      ({ left: 100, right: 300, top: 100, bottom: 300 }) as DOMRect;

    dialog.dispatchEvent(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true }));
    dialog.dispatchEvent(new PointerEvent('pointerup', { clientX: 10, clientY: 10, bubbles: true }));

    expect(events.dismissed).toBe(1);
  });

  it('Given an open dialog, When the body is clicked, Then it stays open', async () => {
    const { open, root, dialog, events } = await render();
    open();
    dialog.getBoundingClientRect = () =>
      ({ left: 100, right: 300, top: 100, bottom: 300 }) as DOMRect;

    const body = root.querySelector('.picker__body');
    body?.dispatchEvent(new PointerEvent('pointerdown', { clientX: 150, clientY: 150, bubbles: true }));
    body?.dispatchEvent(new PointerEvent('pointerup', { clientX: 150, clientY: 150, bubbles: true }));

    expect(events.dismissed).toBe(0);
    expect(dialog.hasAttribute('open')).toBe(true);
  });
});
