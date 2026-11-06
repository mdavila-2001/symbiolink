import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-empty-state-card',
  standalone: true,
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
