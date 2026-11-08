import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ProblemDetails } from '../../../../core/models/view-state.model';
import { ProblemDetailsBannerComponent } from './problem-details-banner.component';

const PROBLEM: ProblemDetails = {
  type: 'https://errors.symbiolink.io/v1/resource-locked',
  title: 'Account Quota Exceeded',
  status: 403,
  detail: 'Profile or premium template limit reached.',
  instance: '/api/v1/profiles',
  code: 'ERR_QUOTA_LOCKED_403',
  timestamp: '2026-11-05T19:00:00Z',
  traceId: 'c8a412f1',
};

async function render() {
  await TestBed.configureTestingModule({
    imports: [ProblemDetailsBannerComponent],
  }).compileComponents();
  const fixture = TestBed.createComponent(ProblemDetailsBannerComponent);
  fixture.componentRef.setInput('problem', PROBLEM);
  const retries: true[] = [];
  fixture.componentInstance.retryRequested.subscribe(() => retries.push(true));
  fixture.detectChanges();
  return { root: fixture.nativeElement as HTMLElement, retries };
}

describe('ProblemDetailsBannerComponent', () => {
  it('Given a problem, When rendered, Then the title, status and code badges and the trace show', async () => {
    const { root } = await render();
    const badges = Array.from(root.querySelectorAll('app-badge')).map((badge) =>
      badge.textContent?.trim(),
    );

    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Account Quota Exceeded');
    expect(badges).toEqual(['HTTP 403', 'Código: ERR_QUOTA_LOCKED_403']);
    expect(root.querySelector('.trace')?.textContent).toContain('c8a412f1');
  });

  it('Given the retry button, When pressed, Then retryRequested emits', async () => {
    const { root, retries } = await render();
    root.querySelector('button')?.click();

    expect(retries).toHaveLength(1);
  });

  it('Given the host, When rendered, Then it has role alert', async () => {
    const { root } = await render();

    expect(root.getAttribute('role')).toBe('alert');
  });

  it('Given the banner, When rendered, Then the panel is danger toned', async () => {
    const { root } = await render();

    expect(root.querySelector('.panel--danger')).not.toBeNull();
  });
});
