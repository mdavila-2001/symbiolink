import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { AvatarComponent } from './avatar.component';

async function render(inputs: Record<string, unknown> = {}) {
  await TestBed.configureTestingModule({ imports: [AvatarComponent] }).compileComponents();
  const fixture = TestBed.createComponent(AvatarComponent);
  fixture.componentRef.setInput('src', '/assets/valeria.svg');
  fixture.componentRef.setInput('alt', 'Retrato de Valeria');
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const image = (fixture.nativeElement as HTMLElement).querySelector('img');
  if (!(image instanceof HTMLImageElement)) {
    throw new Error('app-avatar did not render an <img>');
  }
  return { image };
}

describe('AvatarComponent', () => {
  it('Given a source and alt text, When rendered, Then the image carries both', async () => {
    const { image } = await render();

    expect(image.getAttribute('src')).toBe('/assets/valeria.svg');
    expect(image.getAttribute('alt')).toBe('Retrato de Valeria');
  });

  it('Given no size, When rendered, Then it is large', async () => {
    const { image } = await render();

    expect(image.classList.contains('avatar--lg')).toBe(true);
    expect(image.classList.contains('avatar--sm')).toBe(false);
  });

  it('Given size sm, When rendered, Then it is small', async () => {
    const { image } = await render({ size: 'sm' });

    expect(image.classList.contains('avatar--sm')).toBe(true);
    expect(image.classList.contains('avatar--lg')).toBe(false);
  });
});
