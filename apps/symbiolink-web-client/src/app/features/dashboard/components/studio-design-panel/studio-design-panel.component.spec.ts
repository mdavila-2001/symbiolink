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
  });
});
