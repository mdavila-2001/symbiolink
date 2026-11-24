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

async function render(
  template: ThemeTemplate,
  availability: TemplateAvailability,
  isPreviewing = false,
) {
  TestBed.resetTestingModule();
  await TestBed.configureTestingModule({ imports: [TemplateCardComponent] }).compileComponents();
  const fixture = TestBed.createComponent(TemplateCardComponent);
  fixture.componentRef.setInput('template', template);
  fixture.componentRef.setInput('availability', availability);
  fixture.componentRef.setInput('isPreviewing', isPreviewing);
  const selected: ThemeTemplate[] = [];
  const previewed: ThemeTemplate[] = [];
  let restored = 0;
  fixture.componentInstance.templateSelected.subscribe((value) => selected.push(value));
  fixture.componentInstance.previewRequested.subscribe((value) => previewed.push(value));
  fixture.componentInstance.restoreRequested.subscribe(() => {
    restored += 1;
  });
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const applyButton = root.querySelector('app-button[data-action="apply"] button');
  if (!(applyButton instanceof HTMLButtonElement)) {
    throw new Error('app-template-card did not render apply button');
  }
  const previewButton = root.querySelector('app-button[data-action="preview"] button');
  return {
    root,
    applyButton,
    previewButton: previewButton instanceof HTMLButtonElement ? previewButton : null,
    selected,
    previewed,
    getRestored: () => restored,
  };
}

describe('TemplateCardComponent', () => {
  it('Given a premium template, When rendered, Then a badge says Plan Pro', async () => {
    const { root } = await render(theme('creator'), 'locked');

    expect(root.textContent).toContain('Plan Pro');
  });

  it('Given a basic template, When rendered, Then a badge says it is included in Básico', async () => {
    const { root } = await render(theme('minimal'), 'available');

    expect(root.textContent).toContain('Incluido en Básico');
  });

  it.each([
    ['active', 'Tema activo'],
    ['available', 'Aplicar tema'],
    ['locked', 'Activar con Pro'],
  ] as const)(
    'Given availability %s, When rendered, Then the primary button says "%s"',
    async (availability, label) => {
      const { applyButton } = await render(theme('dark'), availability);

      expect(applyButton.textContent?.trim()).toBe(label);
    },
  );

  it('Given availability active, When rendered, Then the card is marked active, secondary, disabled and omits Probar', async () => {
    const { root, applyButton, previewButton } = await render(theme('minimal'), 'active');

    expect(root.querySelector('.template-card--active')).not.toBeNull();
    expect(applyButton.classList.contains('btn--secondary')).toBe(true);
    expect(applyButton.disabled).toBe(true);
    expect(previewButton).toBeNull();
  });

  it('Given non-active theme, When Probar and Aplicar are clicked, Then semantic previewRequested and templateSelected emit', async () => {
    const creator = theme('creator');
    const { applyButton, previewButton, selected, previewed } = await render(creator, 'locked');

    expect(previewButton?.textContent?.trim()).toBe('Probar');
    previewButton?.click();
    applyButton.click();

    expect(previewed).toEqual([creator]);
    expect(selected).toEqual([creator]);
  });

  it('Given isPreviewing true, When Restaurar is clicked, Then card marks previewing and emits restoreRequested', async () => {
    const dark = theme('dark');
    const { root, previewButton, getRestored } = await render(dark, 'available', true);

    expect(root.querySelector('.template-card--previewing')).not.toBeNull();
    expect(previewButton?.textContent?.trim()).toBe('Restaurar');
    expect(previewButton?.getAttribute('aria-pressed')).toBe('true');
    previewButton?.click();

    expect(getRestored()).toBe(1);
  });

  it('Given the template tokens, When rendered, Then the compact specimen exposes --theme-bg and font label without mini-phone chrome', async () => {
    const dark = theme('dark');
    const { root } = await render(dark, 'available');
    const preview = root.querySelector('.template-card__preview');

    expect(preview instanceof HTMLElement && preview.style.getPropertyValue('--theme-bg')).toBe(
      dark.tokens.global.backgroundColor,
    );
    expect(root.querySelector('.template-card__notch')).toBeNull();
    expect(root.querySelector('.template-card__specimen-font')?.textContent?.trim()).toBe('Inter');
  });
});
