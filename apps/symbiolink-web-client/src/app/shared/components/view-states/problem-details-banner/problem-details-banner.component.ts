import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ProblemDetails } from '../../../../core/models/view-state.model';

@Component({
  selector: 'app-problem-details-banner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './problem-details-banner.component.html',
  styleUrl: './problem-details-banner.component.css',
})
export class ProblemDetailsBannerComponent {
  readonly problem = input.required<ProblemDetails>();
  readonly retryRequested = output<void>();

  requestRetry(): void {
    this.retryRequested.emit();
  }
}
