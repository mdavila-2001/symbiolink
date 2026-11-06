import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ProblemDetails } from '../../../../core/models/view-state.model';
import { ProblemDetailsBannerComponent } from './problem-details-banner.component';

describe('ProblemDetailsBannerComponent', () => {
  const dummyProblem: ProblemDetails = {
    type: 'https://symbiolink.app/errors/internal-error',
    title: 'Error de prueba',
    status: 500,
    detail: 'Ha ocurrido un error inesperado en el servidor.',
    code: 'INTERNAL_ERROR',
    instance: '/api/v1/test',
    timestamp: '2026-11-06T12:00:00Z',
    traceId: 'trace-12345',
  };

  async function renderComponent(problem: ProblemDetails): Promise<{
    element: HTMLElement;
    fixture: ComponentFixture<ProblemDetailsBannerComponent>;
  }> {
    await TestBed.configureTestingModule({
      imports: [ProblemDetailsBannerComponent],
    }).compileComponents();

    const fixture = TestBed.createComponent(ProblemDetailsBannerComponent);
    fixture.componentRef.setInput('problem', problem);
    fixture.detectChanges();

    return { element: fixture.nativeElement as HTMLElement, fixture };
  }

  it('Given ProblemDetails input, When rendered, Then displays RFC 9457 details', async () => {
    const { element } = await renderComponent(dummyProblem);

    expect(element.querySelector('.problem-badge')?.textContent).toContain('HTTP 500');
    expect(element.querySelector('.problem-title')?.textContent?.trim()).toBe('Error de prueba');
    expect(element.querySelector('.problem-detail')?.textContent?.trim()).toBe(
      'Ha ocurrido un error inesperado en el servidor.',
    );
    expect(element.querySelector('.problem-metadata')?.textContent).toContain('/api/v1/test');
    expect(element.querySelector('.problem-metadata')?.textContent).toContain('trace-12345');
  });

  it('Given a problem, When rendered, Then the status is a danger chip and the banner is an alert', async () => {
    const { element } = await renderComponent(dummyProblem);

    expect(element.querySelector('.problem-badge .chip--danger')).not.toBeNull();
    expect(element.querySelector('section')?.getAttribute('role')).toBe('alert');
  });

  it('Given retry button clicked, When triggered, Then emits retryRequested event', async () => {
    const { element, fixture } = await renderComponent(dummyProblem);

    let emitted = false;
    fixture.componentInstance.retryRequested.subscribe(() => {
      emitted = true;
    });

    const buttonEl = element.querySelector('button.sl-btn-secondary') as HTMLButtonElement;
    buttonEl.click();

    expect(emitted).toBe(true);
  });
});
