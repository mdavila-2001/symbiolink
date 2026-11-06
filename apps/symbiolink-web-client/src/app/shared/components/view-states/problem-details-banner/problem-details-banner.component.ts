import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ProblemDetails } from '../../../../core/models/view-state.model';
import { ButtonComponent } from '../../atoms/button/button.component';
import { ChipComponent } from '../../atoms/chip/chip.component';
import { PanelComponent } from '../../molecules/panel/panel.component';

@Component({
  selector: 'app-problem-details-banner',
  standalone: true,
  imports: [ButtonComponent, ChipComponent, PanelComponent],
  host: { role: 'alert' },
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
