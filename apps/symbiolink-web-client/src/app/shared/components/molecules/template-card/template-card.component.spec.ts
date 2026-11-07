import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import {
  TemplateAvailability,
  TemplateId,
  ThemeTemplate,
} from '../../../../core/models/theme-template.model';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { TemplateCardComponent } from './template-card.component';

function theme(id: TemplateId): ThemeTemplate {
  TestBed.configureTestingModule({});
  return TestBed.inject(ThemeEngineService).findById(id);
}

async function render(template: ThemeTemplate, availability: TemplateAvailability) {
  TestBed.resetTestingModule();
  await TestBed.configureTestingModule({ imports: [TemplateCardComponent] }).compileComponents();
  const fixture = TestBed.createComponent(TemplateCardComponent);
  fixture.componentRef.setInput('template', template);
  fixture.componentRef.setInput('availability', availability);
  const selected: ThemeTemplate[] = [];
  fixture.componentInstance.templateSelected.subscribe((value) => selected.push(value));
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const button = root.querySelector('button');
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error('app-template-card did not render a button');
  }
  return { root, button, selected };
}

describe('TemplateCardComponent', () => {
  it('Given a premium template, When rendered, Then a badge says Plan Pro', async () => {
    const { root } = await render(theme('creator'), 'locked');

    expect(root.querySelector('app-badge')?.textContent?.trim()).toBe('Plan Pro');
  });

  it('Given a basic template, When rendered, Then a badge says it is included in Básico', async () => {
    const { root } = await render(theme('minimal'), 'available');

    expect(root.querySelector('app-badge')?.textContent?.trim()).toBe('Incluido en Básico');
  });

  it.each([
    ['active', 'Tema activo'],
    ['available', 'Aplicar tema'],
    ['locked', 'Activar con Pro'],
  ] as const)(
    'Given availability %s, When rendered, Then the button says "%s"',
    async (availability, label) => {
      const { button } = await render(theme('dark'), availability);

      expect(button.textContent?.trim()).toBe(label);
    },
  );

  it('Given availability active, When rendered, Then the card is marked active and the button is secondary', async () => {
    const { root, button } = await render(theme('minimal'), 'active');

    expect(root.querySelector('.template-card--active')).not.toBeNull();
    expect(button.classList.contains('btn--secondary')).toBe(true);
  });

  it('Given the button, When pressed, Then templateSelected emits the template', async () => {
    const dark = theme('dark');
    const { button, selected } = await render(dark, 'available');
    button.click();

    expect(selected).toEqual([dark]);
  });

  it('Given the template tokens, When rendered, Then the preview exposes --theme-bg with the background color', async () => {
    const dark = theme('dark');
    const { root } = await render(dark, 'available');
    const preview = root.querySelector('.template-card__preview');

    expect(preview instanceof HTMLElement && preview.style.getPropertyValue('--theme-bg')).toBe(
      dark.tokens.global.backgroundColor,
    );
  });
});
