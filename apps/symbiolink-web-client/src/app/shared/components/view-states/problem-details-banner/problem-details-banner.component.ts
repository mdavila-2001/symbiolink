import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ProblemDetails } from '../../../../core/models/view-state.model';
import { BadgeComponent } from '../../atoms/badge/badge.component';
import { ButtonComponent } from '../../atoms/button/button.component';
import { PanelComponent } from '../../molecules/panel/panel.component';

/** Error RFC 9457: panel de peligro con estado HTTP, código, rastro y un botón para reintentar. */
@Component({
  selector: 'app-problem-details-banner',
  standalone: true,
  imports: [PanelComponent, BadgeComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { role: 'alert' },
  templateUrl: './problem-details-banner.component.html',
  styleUrl: './problem-details-banner.component.css',
})
export class ProblemDetailsBannerComponent {
  readonly problem = input.required<ProblemDetails>();
  readonly retryRequested = output<void>();
}
