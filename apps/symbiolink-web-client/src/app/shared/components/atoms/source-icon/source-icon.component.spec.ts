import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { SourceIconComponent } from './source-icon.component';

describe('SourceIconComponent', () => {
  it.each([
    'briefcase',
    'github',
    'spotify',
    'behance',
    'snapchat',
    'youtube',
    'facebook',
    'x',
    'instagram',
    'tiktok',
    'linkedin',
    'twitch',
    'whatsapp',
    'discord',
    'dribbble',
    'globe',
  ])('Given iconKey %s, When rendered, Then vector SVG icon displays', async (iconKey) => {
    await TestBed.configureTestingModule({ imports: [SourceIconComponent] }).compileComponents();
    const fixture = TestBed.createComponent(SourceIconComponent);
    fixture.componentRef.setInput('iconKey', iconKey);
    fixture.componentRef.setInput('label', `Fuente ${iconKey}`);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('svg')).toBeTruthy();
    expect(root.querySelector('.source-icon')?.getAttribute('aria-label')).toBe(`Fuente ${iconKey}`);
  });

  it('Given iconUrl, When provided, Then custom image renders instead of SVG', async () => {
    await TestBed.configureTestingModule({ imports: [SourceIconComponent] }).compileComponents();
    const fixture = TestBed.createComponent(SourceIconComponent);
    fixture.componentRef.setInput('iconUrl', '/api/v1/media/files/custom.webp');
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('img')?.getAttribute('src')).toBe('/api/v1/media/files/custom.webp');
    expect(root.querySelector('svg')).toBeNull();
  });
});
