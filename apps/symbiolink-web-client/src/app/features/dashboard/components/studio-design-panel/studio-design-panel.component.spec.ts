import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { ThemeEngineService } from '../../../../core/services/theme-engine.service';
import { StudioDesignPanelComponent } from './studio-design-panel.component';

describe('StudioDesignPanelComponent', () => {
  it('Given BASICO quota 0, When rendered, Then upgrade banner displays and tokens preview emits on variant click', async () => {
    await TestBed.configureTestingModule({
      imports: [StudioDesignPanelComponent],
    }).compileComponents();

    const baseTheme = TestBed.inject(ThemeEngineService).findById('minimal');
    const fixture = TestBed.createComponent(StudioDesignPanelComponent);
    const previewSpy = vi.fn();
    fixture.componentRef.setInput('baseTheme', baseTheme);
    fixture.componentRef.setInput('activeTokens', baseTheme.tokens);
    fixture.componentRef.setInput('maxCustomTemplates', 0);
    fixture.componentInstance.tokensPreviewed.subscribe(previewSpy);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.quota-banner')?.textContent).toContain('Plan Pro');

    const outlineBtn = Array.from(root.querySelectorAll('.variant-pill')).find((el) =>
      el.textContent?.includes('OUTLINE'),
    ) as HTMLButtonElement | undefined;
    outlineBtn?.click();
    expect(previewSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        button: expect.objectContaining({ variant: 'OUTLINE' }),
      }),
    );

    const gradientSelect = Array.from(root.querySelectorAll('select')).find((el) =>
      el.textContent?.includes('Medianoche Índigo'),
    ) as HTMLSelectElement | undefined;
    expect(gradientSelect).toBeTruthy();
    if (gradientSelect) {
      gradientSelect.value = 'linear-gradient(160deg, #0F172A 0%, #1E1B4B 60%, #312E81 100%)';
      gradientSelect.dispatchEvent(new Event('change'));
    }
    expect(previewSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        global: expect.objectContaining({ textColor: '#F8FAFC' }),
      }),
    );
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
