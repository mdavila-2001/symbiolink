import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { ButtonComponent } from '../../atoms/button/button.component';
import { PanelComponent } from '../../molecules/panel/panel.component';

@Component({
  selector: 'app-empty-state-card',
  standalone: true,
  imports: [ButtonComponent, PanelComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './empty-state-card.component.html',
  styleUrl: './empty-state-card.component.css',
})
export class EmptyStateCardComponent {
  readonly title = input.required<string>();
  readonly description = input.required<string>();
  readonly actionLabel = input.required<string>();
  readonly actionTriggered = output<void>();

  triggerPrimaryAction(): void {
    this.actionTriggered.emit();
  }
}
