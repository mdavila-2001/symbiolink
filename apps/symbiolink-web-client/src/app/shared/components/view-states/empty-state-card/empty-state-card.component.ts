import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BadgeComponent } from '../../atoms/badge/badge.component';
import { ButtonComponent } from '../../atoms/button/button.component';
import { PanelComponent } from '../../molecules/panel/panel.component';

/** Estado vacío: panel tenue con título, explicación y una acción principal. */
@Component({
  selector: 'app-empty-state-card',
  standalone: true,
  imports: [PanelComponent, BadgeComponent, ButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './empty-state-card.component.html',
  styleUrl: './empty-state-card.component.css',
})
export class EmptyStateCardComponent {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly actionLabel = input.required<string>();
  readonly actionTriggered = output<void>();
}
