import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ProblemDetails } from '../../../../core/models/view-state.model';
import { ProblemDetailsBannerComponent } from './problem-details-banner.component';

const PROBLEM: ProblemDetails = {
  type: 'https://symbiolink.app/errors/internal-error',
  title: 'Error de prueba',
  status: 500,
  detail: 'Ha ocurrido un error inesperado en el servidor.',
  code: 'INTERNAL_ERROR',
  instance: '/api/v1/test',
  timestamp: '2026-11-06T12:00:00Z',
  traceId: 'trace-12345',
};

async function render() {
  await TestBed.configureTestingModule({ imports: [ProblemDetailsBannerComponent] }).compileComponents();
  const fixture = TestBed.createComponent(ProblemDetailsBannerComponent);
  fixture.componentRef.setInput('problem', PROBLEM);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;
  return { fixture, root, button: root.querySelector('button') as HTMLButtonElement };
}

describe('ProblemDetailsBannerComponent', () => {
  it('Given a problem, When rendered, Then the title, detail and trace are shown', async () => {
    const { root } = await render();

    expect(root.querySelector('h2')?.textContent?.trim()).toBe('Error de prueba');
    expect(root.querySelector('.problem-detail')?.textContent?.trim()).toBe(PROBLEM.detail);
    expect(root.querySelector('.problem-trace')?.textContent).toContain('/api/v1/test');
    expect(root.querySelector('.problem-trace')?.textContent).toContain('trace-12345');
  });

  it('Given a problem, When rendered, Then the status is a danger chip next to the code chip', async () => {
    const { root } = await render();

    const chips = Array.from(root.querySelectorAll('app-chip')).map((chip) => chip.textContent?.trim());
    expect(chips).toEqual(['HTTP 500', 'Código INTERNAL_ERROR']);
    expect(root.querySelector('.chip--danger')).not.toBeNull();
  });

  it('Given the banner, When rendered, Then the host is announced as an alert', async () => {
    const { root } = await render();

    expect(root.getAttribute('role')).toBe('alert');
  });

  it('Given the retry button, When clicked, Then retryRequested emits once', async () => {
    const { fixture, button } = await render();
    let emitted = 0;
    fixture.componentInstance.retryRequested.subscribe(() => (emitted += 1));

    button.click();

    expect(emitted).toBe(1);
  });
});
