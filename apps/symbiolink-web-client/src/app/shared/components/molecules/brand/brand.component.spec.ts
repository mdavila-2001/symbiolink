import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { BrandComponent } from './brand.component';

interface BrandInputs {
  readonly name?: string;
  readonly homeLink?: string;
  readonly showLogo?: boolean;
}

async function render(inputs: BrandInputs = {}): Promise<HTMLElement> {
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
  it('Given the default name, When rendered, Then the mark shows "S" and is aria-hidden', async () => {
    const mark = (await render()).querySelector('.brand__mark');

    expect(mark?.textContent?.trim()).toBe('S');
    expect(mark?.getAttribute('aria-hidden')).toBe('true');
  });

  it('Given a homeLink, When rendered, Then the name is an anchor to it', async () => {
    const name = (await render({ homeLink: '/dashboard' })).querySelector('.brand__name');

    expect(name?.tagName).toBe('A');
    expect(name?.getAttribute('href')).toBe('/dashboard');
  });

  it('Given no homeLink, When rendered, Then the name is a span', async () => {
    const name = (await render()).querySelector('.brand__name');

    expect(name?.tagName).toBe('SPAN');
  });

  it('Given the name "SymbioLink Studio", When rendered, Then the wordmark shows it', async () => {
    const root = await render({ name: 'SymbioLink Studio' });

    expect(root.querySelector('.brand__name')?.textContent?.trim()).toBe('SymbioLink Studio');
  });

  it('Given showLogo is true, When rendered, Then the symbiote logo icon image is rendered with src "/assets/logo-icon.svg"', async () => {
    const root = await render({ showLogo: true });
    const img = root.querySelector<HTMLImageElement>('.brand__icon');

    expect(img).not.toBeNull();
    expect(img?.getAttribute('src')).toBe('/assets/logo-icon.svg');
    expect(root.querySelector('.brand__mark--logo')).not.toBeNull();
  });
});
