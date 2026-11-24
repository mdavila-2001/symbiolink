import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import type { StageViewportMode } from '../live-device-preview/preview-rows.model';
import { PreviewStageBarComponent } from './preview-stage-bar.component';

describe('PreviewStageBarComponent', () => {
  it('Given stage props, When rendered and Desktop toggled, Then title, profile link and viewportChanged emit', async () => {
    await TestBed.configureTestingModule({
      imports: [PreviewStageBarComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(PreviewStageBarComponent);
    fixture.componentRef.setInput('panelTitle', 'Lienzo interactivo en vivo');
    fixture.componentRef.setInput('viewport', 'mobile');
    fixture.componentRef.setInput('username', 'valeria.arch');

    const emitted: StageViewportMode[] = [];
    fixture.componentInstance.viewportChanged.subscribe((mode) => emitted.push(mode));
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.textContent).toContain('Lienzo interactivo en vivo');
    expect(root.querySelector('app-link-button a')?.getAttribute('href')).toBe('/valeria.arch');

    const buttons = Array.from(root.querySelectorAll('.viewport-btn')) as HTMLButtonElement[];
    expect(buttons[0].getAttribute('aria-pressed')).toBe('true');
    expect(buttons[1].getAttribute('aria-pressed')).toBe('false');

    buttons[1].click();
    expect(emitted).toEqual(['desktop']);
  });
});
