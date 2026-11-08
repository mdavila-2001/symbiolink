import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TextareaComponent } from './textarea.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [TextareaComponent] }).compileComponents();
  const fixture = TestBed.createComponent(TextareaComponent);
  fixture.componentRef.setInput('fieldId', 'bio');
  fixture.componentRef.setInput('label', 'Biografía');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const area = (fixture.nativeElement as HTMLElement).querySelector('textarea');
  if (!(area instanceof HTMLTextAreaElement)) {
    throw new Error('app-textarea did not render a <textarea>');
  }
  return { fixture, area };
}

describe('TextareaComponent', () => {
  it('Given value "Hola", When rendered, Then the textarea shows it', async () => {
    const { area } = await render({ value: 'Hola' });

    expect(area.value).toBe('Hola');
  });

  it('Given the user types, When input fires, Then value() updates (two-way)', async () => {
    const { fixture, area } = await render();

    area.value = 'Nueva bio';
    area.dispatchEvent(new Event('input'));

    expect(fixture.componentInstance.value()).toBe('Nueva bio');
  });

  it('Given rows 6, When rendered, Then the rows attribute is 6', async () => {
    const { area } = await render({ rows: 6 });

    expect(area.rows).toBe(6);
  });

  it('Given maxLength 250, When rendered, Then the maxlength attribute is 250', async () => {
    const { area } = await render({ maxLength: 250 });

    expect(area.getAttribute('maxlength')).toBe('250');
  });

  it('Given an error, When rendered, Then the textarea is invalid and points to the message', async () => {
    const { area } = await render({ error: 'Máximo 250 caracteres' });

    expect(area.getAttribute('aria-invalid')).toBe('true');
    expect(area.getAttribute('aria-describedby')).toBe('bio-error');
  });

  it('Given disabled, When rendered, Then the textarea is disabled', async () => {
    const { area } = await render({ disabled: true });

    expect(area.disabled).toBe(true);
  });
});
