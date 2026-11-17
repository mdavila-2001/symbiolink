import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import type { TemplateViewDto } from '../../../../core/models/template-api.model';
import { AdminTemplatesTabComponent } from './admin-templates-tab.component';

const MOCK_ACTIVE_TEMPLATE: TemplateViewDto = {
  id: 'tmpl-dark-01',
  studioAlias: 'dark',
  name: 'Dark Studio',
  description: 'Tema oscuro profesional',
  category: 'DARK',
  isPremium: false,
  active: true,
  version: 1,
  previewImageUrl: '/assets/dark.svg',
  tokens: {
    global: {
      fontFamily: 'Inter',
      backgroundColor: '#000000',
      textColor: '#ffffff',
      accentColor: '#38bdf8',
    },
    card: {
      backgroundColor: '#18181b',
      textColor: '#ffffff',
      borderWidth: '1px',
      borderColor: '#27272a',
      borderRadius: '8px',
      shadow: 'none',
    },
    button: {
      variant: 'SOLID',
      backgroundColor: '#2563eb',
      textColor: '#ffffff',
      borderColor: '#3b82f6',
      borderWidth: '1px',
      borderRadius: '8px',
      hoverBackgroundColor: '#1d4ed8',
      hoverTextColor: '#ffffff',
      hoverBorderColor: '#2563eb',
      hoverScale: 1,
    },
    avatar: {
      borderRadius: '50%',
      borderWidth: '2px',
      borderColor: '#38bdf8',
    },
    animation: {
      enabled: false,
      type: 'NONE',
      durationMs: 0,
    },
    backgroundMedia: null,
    customCssVariables: {},
  },
};

const MOCK_INACTIVE_TEMPLATE: TemplateViewDto = {
  ...MOCK_ACTIVE_TEMPLATE,
  id: 'tmpl-cyber-01',
  studioAlias: 'cyber',
  name: 'Cyberpunk Neon',
  active: false,
  isPremium: true,
};

describe('AdminTemplatesTabComponent', () => {
  let fixture: ComponentFixture<AdminTemplatesTabComponent>;
  let component: AdminTemplatesTabComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminTemplatesTabComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(AdminTemplatesTabComponent);
    component = fixture.componentInstance;
  });

  it('Given active and inactive templates, When rendered, Then card titles and badges are visible', () => {
    fixture.componentRef.setInput('templates', [MOCK_ACTIVE_TEMPLATE, MOCK_INACTIVE_TEMPLATE]);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Dark Studio');
    expect(text).toContain('Cyberpunk Neon');
    expect(text).toContain('Publicado');
    expect(text).toContain('Borrador');
    expect(text).toContain('PRO');
  });

  it('Given an active template, When clicking deactivate and confirming, Then deactivateRequested is emitted', () => {
    fixture.componentRef.setInput('templates', [MOCK_ACTIVE_TEMPLATE]);
    fixture.detectChanges();

    let emittedId: string | undefined;
    component.deactivateRequested.subscribe((id) => {
      emittedId = id;
    });

    const button = fixture.nativeElement.querySelector('button[aria-label="Desactivar Dark Studio"]') as HTMLButtonElement | null;
    expect(button).not.toBeNull();
    button?.click();
    fixture.detectChanges();

    expect(emittedId).toBeUndefined();
    const confirmDialog = fixture.nativeElement.querySelector('[role="alertdialog"]');
    expect(confirmDialog).not.toBeNull();

    const buttons = Array.from(confirmDialog.querySelectorAll('button')) as HTMLButtonElement[];
    const confirmBtn = buttons.find((b) => b.textContent?.includes('Confirmar desactivación'));
    confirmBtn?.click();
    fixture.detectChanges();

    expect(emittedId).toBe('tmpl-dark-01');
  });

  it('Given an inactive template, When clicking Publicar PRO and confirming, Then publishRequested is emitted with isPremium true', () => {
    fixture.componentRef.setInput('templates', [MOCK_INACTIVE_TEMPLATE]);
    fixture.detectChanges();

    let emittedPayload: { id: string; isPremium: boolean } | undefined;
    component.publishRequested.subscribe((payload) => {
      emittedPayload = payload;
    });

    const button = fixture.nativeElement.querySelector(
      'button[aria-label="Publicar Cyberpunk Neon como PRO"]',
    ) as HTMLButtonElement | null;
    expect(button).not.toBeNull();
    button?.click();
    fixture.detectChanges();

    const confirmDialog = fixture.nativeElement.querySelector('[role="alertdialog"]');
    const buttons = Array.from(confirmDialog.querySelectorAll('button')) as HTMLButtonElement[];
    const confirmBtn = buttons.find((b) => b.textContent?.includes('Confirmar publicación'));
    confirmBtn?.click();
    fixture.detectChanges();

    expect(emittedPayload).toEqual({ id: 'tmpl-cyber-01', isPremium: true });
  });

  it('Given a pending confirmation, When clicking Cancelar, Then dialog closes without emitting', () => {
    fixture.componentRef.setInput('templates', [MOCK_ACTIVE_TEMPLATE]);
    fixture.detectChanges();

    let emitted = false;
    component.deactivateRequested.subscribe(() => {
      emitted = true;
    });

    const button = fixture.nativeElement.querySelector('button[aria-label="Desactivar Dark Studio"]') as HTMLButtonElement;
    button.click();
    fixture.detectChanges();

    const confirmDialog = fixture.nativeElement.querySelector('[role="alertdialog"]');
    const buttons = Array.from(confirmDialog.querySelectorAll('button')) as HTMLButtonElement[];
    const cancelBtn = buttons.find((b) => b.textContent?.includes('Cancelar'));
    cancelBtn?.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alertdialog"]')).toBeNull();
    expect(emitted).toBe(false);
  });

  it('Given no templates and not loading, When rendered, Then empty state card is displayed', () => {
    fixture.componentRef.setInput('templates', []);
    fixture.componentRef.setInput('loading', false);
    fixture.detectChanges();

    const empty = fixture.nativeElement.querySelector('app-empty-state-card');
    expect(empty).not.toBeNull();
  });

  it('Given loading is true with empty templates, When rendered, Then skeleton loader is displayed', () => {
    fixture.componentRef.setInput('templates', []);
    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    const skeletons = fixture.nativeElement.querySelectorAll('app-skeleton-loader');
    expect(skeletons.length).toBeGreaterThan(0);
  });
});
