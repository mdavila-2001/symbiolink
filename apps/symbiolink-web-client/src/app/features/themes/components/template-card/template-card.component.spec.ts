import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { TemplateAvailability, ThemeTemplate } from '../../../../core/models/theme-template.model';
import { TemplateCardComponent } from './template-card.component';

const THEME: ThemeTemplate = {
  id: 'dark',
  studioAlias: 'Noche',
  name: 'Dark',
  description: 'Fondo oscuro',
  category: 'DARK',
  isPremium: false,
  active: true,
  version: 1,
  previewImageUrl: '',
  tokens: {
    global: { fontFamily: 'Inter', backgroundColor: '#111111', textColor: '#ffffff', accentColor: '#22d3ee' },
    card: {
      backgroundColor: '#1f1f1f',
      textColor: '#ffffff',
      borderWidth: '0px',
      borderColor: '#000000',
      borderRadius: '8px',
      shadow: 'none',
    },
    button: {
      variant: 'SOLID',
      backgroundColor: '#22d3ee',
      textColor: '#000000',
      borderColor: '#22d3ee',
      borderWidth: '0px',
      borderRadius: '8px',
      hoverBackgroundColor: '#06b6d4',
      hoverTextColor: '#000000',
      hoverBorderColor: '#06b6d4',
      hoverScale: 1,
    },
    avatar: { borderRadius: '50%', borderWidth: '0px', borderColor: '#000000' },
    animation: { enabled: false, type: 'NONE', durationMs: 0 },
    backgroundMedia: undefined,
    customCssVariables: {},
  },
};

async function render(inputs: { template?: ThemeTemplate; availability?: TemplateAvailability } = {}) {
  await TestBed.configureTestingModule({ imports: [TemplateCardComponent] }).compileComponents();
  const fixture = TestBed.createComponent(TemplateCardComponent);
  fixture.componentRef.setInput('template', inputs.template ?? THEME);
  fixture.componentRef.setInput('availability', inputs.availability ?? 'available');
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  const button = root.querySelector('button');
  if (!(button instanceof HTMLButtonElement)) {
    throw new Error('app-template-card did not render a button');
  }
  return { fixture, root, button };
}

describe('TemplateCardComponent', () => {
  it('Given a free theme, When rendered, Then it shows its name and the "Incluido en Básico" badge', async () => {
    const { root } = await render();

    expect(root.querySelector('h3')?.textContent?.trim()).toBe('Dark');
    expect(root.textContent).toContain('Incluido en Básico');
  });

  it('Given a premium theme, When rendered, Then it shows the "Plan Pro" badge', async () => {
    const { root } = await render({ template: { ...THEME, isPremium: true } });

    expect(root.textContent).toContain('Plan Pro');
  });

  it.each([
    ['available', 'Aplicar tema', 'btn--primary'],
    ['active', 'Tema activo', 'btn--secondary'],
    ['locked', 'Activar con Pro', 'btn--primary'],
  ] as const)('Given availability %s, When rendered, Then the action reads "%s" with style %s', async (availability, label, variantClass) => {
    const { button } = await render({ availability });

    expect(button.textContent?.trim()).toBe(label);
    expect(button.classList.contains(variantClass)).toBe(true);
  });

  it('Given the active theme, When rendered, Then the card is highlighted', async () => {
    const { root } = await render({ availability: 'active' });

    expect(root.querySelector('.template-card--active')).not.toBeNull();
  });

  it('Given the action is pressed, When clicked, Then templateSelected emits the template', async () => {
    const { fixture, button } = await render();
    const emitted: ThemeTemplate[] = [];
    fixture.componentInstance.templateSelected.subscribe((template) => emitted.push(template));

    button.click();

    expect(emitted).toEqual([THEME]);
  });

  it('Given the theme tokens, When rendered, Then the contrast preview uses its colors', async () => {
    const { root } = await render();

    const preview = root.querySelector('.template-card__preview');
    expect(preview).toBeInstanceOf(HTMLElement);
    expect((preview as HTMLElement).style.backgroundColor).toBe('rgb(17, 17, 17)');
  });
});
