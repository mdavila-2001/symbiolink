import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ProblemDetails } from '../../../core/models/view-state.model';

@Component({
  selector: 'app-problem-details-banner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="sl-panel"
      role="alert"
      style="background-color: var(--sl-color-danger-surface); padding: 24px;"
    >
      <div class="sl-panel-header">
        <div>
          <span class="sl-chip sl-chip-danger" style="background-color: #fee2e2; color: var(--sl-color-danger);">
            Error RFC 9457 · HTTP {{ problem().status }}
          </span>
          <h2 class="sl-panel-title" style="margin-top: 10px; color: var(--sl-color-danger);">
            {{ problem().title }}
          </h2>
        </div>
        <span class="sl-chip sl-chip-neutral sl-tabular">Código: {{ problem().code }}</span>
      </div>

      <p style="font-size: 0.9375rem; color: var(--sl-color-ink); margin-bottom: 14px;">
        {{ problem().detail }}
      </p>

      <div
        style="
          background-color: var(--sl-color-surface);
          border-radius: var(--sl-radius-sm);
          padding: 12px 16px;
          font-size: 0.8125rem;
          color: var(--sl-color-ink-secondary);
          margin-bottom: 18px;
        "
      >
        <p class="sl-tabular">Instancia: {{ problem().instance }} · Trace ID: {{ problem().traceId }}</p>
      </div>

      <button type="button" class="sl-btn sl-btn-secondary" (click)="requestRetry()">
        Restablecer vista y reintentar
      </button>
    </section>
  `,
})
export class ProblemDetailsBannerComponent {
  readonly problem = input.required<ProblemDetails>();
  readonly retryRequested = output<void>();

  requestRetry(): void {
    this.retryRequested.emit();
  }
}
