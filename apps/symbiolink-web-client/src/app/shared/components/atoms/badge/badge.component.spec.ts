import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { Tone } from '../atoms.model';
import { BadgeComponent, formatBadgeCount } from './badge.component';

interface BadgeInputs {
  readonly tone?: Tone;
  readonly count?: number;
  readonly label?: string;
}

async function render(inputs: BadgeInputs): Promise<HTMLElement> {
  await TestBed.configureTestingModule({ imports: [BadgeComponent] }).compileComponents();
  const fixture = TestBed.createComponent(BadgeComponent);
  for (const [name, value] of Object.entries(inputs)) {
    fixture.componentRef.setInput(name, value);
  }
  fixture.detectChanges();
  const badge = (fixture.nativeElement as HTMLElement).querySelector('.badge');
  if (!(badge instanceof HTMLElement)) {
    throw new Error('app-badge did not render .badge');
  }
  return badge;
}

describe('BadgeComponent', () => {
  it('Given count 5, When rendered, Then the text is "5"', async () => {
    expect((await render({ count: 5 })).textContent?.trim()).toBe('5');
  });

  it('Given count 120, When rendered, Then the text is "99+"', async () => {
    expect((await render({ count: 120 })).textContent?.trim()).toBe('99+');
  });

  it('Given no count and label "Nuevo", When rendered, Then the text is "Nuevo"', async () => {
    expect((await render({ label: 'Nuevo' })).textContent?.trim()).toBe('Nuevo');
  });

  it('Given label "Pro" and count 3, When rendered, Then the label wins', async () => {
    expect((await render({ label: 'Pro', count: 3 })).textContent?.trim()).toBe('Pro');
  });

  it('Given tone danger, When rendered, Then the badge has class badge--danger', async () => {
    expect((await render({ tone: 'danger', count: 1 })).classList.contains('badge--danger')).toBe(
      true,
    );
  });
});

describe('formatBadgeCount', () => {
  it.each([
    [undefined, ''],
    [0, '0'],
    [99, '99'],
    [100, '99+'],
  ])('Given %s, When formatted, Then it is "%s"', (count, expected) => {
    expect(formatBadgeCount(count)).toBe(expected);
  });
});
