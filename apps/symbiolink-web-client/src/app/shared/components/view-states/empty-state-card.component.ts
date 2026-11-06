import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-empty-state-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="sl-panel"
      style="background-color: var(--sl-color-surface-subtle); text-align: left; padding: 28px;"
    >
      <span class="sl-chip sl-chip-neutral">Colección vacía</span>
      <h2 class="sl-panel-title" style="margin-top: 12px; font-size: 1.25rem;">{{ title() }}</h2>
      <p class="sl-panel-description" style="max-width: 58ch; margin-top: 8px; margin-bottom: 20px;">
        {{ description() }}
      </p>
      <button type="button" class="sl-btn sl-btn-primary" (click)="triggerPrimaryAction()">
        {{ actionLabel() }}
      </button>
    </section>
  `,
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
