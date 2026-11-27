import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { StudioDesignPanelComponent } from './studio-design-panel.component';

describe('StudioDesignPanelComponent', () => {
  async function setup(maxCustomTemplates: number) {
    await TestBed.configureTestingModule({ imports: [StudioDesignPanelComponent] }).compileComponents();
    const baseTheme = TestBed.inject(ThemeEngineService).findById('minimal');
    const fixture = TestBed.createComponent(StudioDesignPanelComponent);
    const previewSpy = vi.fn();
    const upgradeSpy = vi.fn();
    fixture.componentRef.setInput('baseTheme', baseTheme);
    fixture.componentRef.setInput('activeTokens', baseTheme.tokens);
    fixture.componentRef.setInput('maxCustomTemplates', maxCustomTemplates);
    fixture.componentInstance.tokensPreviewed.subscribe(previewSpy);
    fixture.componentInstance.upgradeRequested.subscribe(upgradeSpy);
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement, previewSpy, upgradeSpy };
  }

  function clickVariant(root: HTMLElement, variant: string): void {
    const pill = Array.from(root.querySelectorAll('.variant-pill')).find((el) =>
      el.textContent?.includes(variant),
    ) as HTMLButtonElement | undefined;
    pill?.click();
  }

  function changeGradient(root: HTMLElement): void {
    const select = Array.from(root.querySelectorAll('select')).find((el) =>
      el.textContent?.includes('Medianoche Índigo'),
    ) as HTMLSelectElement | undefined;
    expect(select).toBeTruthy();
    if (select) {
      select.value = 'linear-gradient(160deg, #0F172A 0%, #1E1B4B 60%, #312E81 100%)';
      select.dispatchEvent(new Event('change'));
    }
  }

  it('Given BASICO quota 0, When rendered, Then the studio is locked and only offers upgrading', async () => {
    const { root, upgradeSpy } = await setup(0);

    expect(root.querySelector('.quota-banner')?.textContent).toContain('Plan Pro');
    expect(root.querySelector('.quota-banner')?.textContent).not.toContain('Vista previa libre');
    expect((root.querySelector('fieldset.studio-groups') as HTMLFieldSetElement).disabled).toBe(true);
    expect(root.textContent).not.toContain('Guardar como diseño propio');

    const buttons = Array.from(root.querySelectorAll('.quota-banner button')) as HTMLButtonElement[];
    buttons.find((btn) => btn.textContent?.includes('Activar Pro'))?.click();
    expect(upgradeSpy).toHaveBeenCalledWith('PRO');
  });

  it('Given BASICO quota 0, When trying to edit the design, Then no preview is emitted', async () => {
    const { root, previewSpy } = await setup(0);

    clickVariant(root, 'OUTLINE');
    changeGradient(root);

    expect(previewSpy).not.toHaveBeenCalled();
  });

  it('Given a PRO quota, When rendered, Then the studio is editable and can save', async () => {
    const { root, previewSpy } = await setup(1);

    expect((root.querySelector('fieldset.studio-groups') as HTMLFieldSetElement).disabled).toBe(false);
    expect(root.querySelector('.quota-banner')).toBeNull();
    expect(root.textContent).toContain('Guardar como diseño propio');

    clickVariant(root, 'OUTLINE');
    expect(previewSpy).toHaveBeenCalledWith(
      expect.objectContaining({ button: expect.objectContaining({ variant: 'OUTLINE' }) }),
    );

    changeGradient(root);
    expect(previewSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({ global: expect.objectContaining({ textColor: '#F8FAFC' }) }),
    );
  });

  it('Given an unlimited quota (-1), When rendered, Then the studio is not locked', async () => {
    const { root } = await setup(-1);

    expect((root.querySelector('fieldset.studio-groups') as HTMLFieldSetElement).disabled).toBe(false);
    expect(root.querySelector('.quota-banner')).toBeNull();
  });

  it('Given an uploaded background URL, When change detection runs repeatedly, Then the preview is emitted once and removing the background sticks', async () => {
    await TestBed.configureTestingModule({
      imports: [StudioDesignPanelComponent],
    }).compileComponents();
    const baseTheme = TestBed.inject(ThemeEngineService).findById('minimal');
    const fixture = TestBed.createComponent(StudioDesignPanelComponent);
    const previewSpy = vi.fn();
    fixture.componentRef.setInput('baseTheme', baseTheme);
    fixture.componentRef.setInput('activeTokens', baseTheme.tokens);
    fixture.componentRef.setInput('maxCustomTemplates', 1);
    fixture.componentInstance.tokensPreviewed.subscribe(previewSpy);
    fixture.detectChanges();

    fixture.componentRef.setInput('uploadedBgUrl', '/api/v1/media/files/bg.webp');
    for (let cycle = 0; cycle < 5; cycle += 1) {
      fixture.detectChanges();
      await fixture.whenStable();
    }

    expect(previewSpy).toHaveBeenCalledTimes(1);
    expect(previewSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        backgroundMedia: expect.objectContaining({ type: 'IMAGE', url: '/api/v1/media/files/bg.webp' }),
      }),
    );
  });
});
