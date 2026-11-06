import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { BrandComponent } from './brand.component';

async function render(inputs: Record<string, unknown> = {}): Promise<HTMLElement> {
  await TestBed.configureTestingModule({
    imports: [BrandComponent],
    providers: [provideRouter([])],
  }).compileComponents();
  const fixture = TestBed.createComponent(BrandComponent);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('BrandComponent', () => {
  it('Given the defaults, When rendered, Then a decorative mark shows the initial and the name is plain text', async () => {
    const root = await render();

    const mark = root.querySelector('.brand__mark');
    expect(mark?.textContent?.trim()).toBe('S');
    expect(mark?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.brand__name')?.textContent?.trim()).toBe('SymbioLink');
    expect(root.querySelector('a')).toBeNull();
  });

  it('Given a custom name, When rendered, Then the mark uses its first letter', async () => {
    const root = await render({ name: 'Orbita' });

    expect(root.querySelector('.brand__mark')?.textContent?.trim()).toBe('O');
    expect(root.querySelector('.brand__name')?.textContent?.trim()).toBe('Orbita');
  });

  it('Given a home link, When rendered, Then the name is a link to it', async () => {
    const root = await render({ name: 'SymbioLink Studio', homeLink: '/dashboard' });

    const link = root.querySelector('a.brand__name');
    expect(link?.getAttribute('href')).toBe('/dashboard');
    expect(link?.textContent?.trim()).toBe('SymbioLink Studio');
  });
});
