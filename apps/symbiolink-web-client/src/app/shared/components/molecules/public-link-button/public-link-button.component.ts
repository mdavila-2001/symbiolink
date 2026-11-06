import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { LinkId, StandardLinkNode } from '../../../core/models/bio-link.model';

@Component({
  selector: 'app-public-link-button',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      class="sl-public-link-row sl-motion-item sl-motion-delay-1"
      [href]="link().redirectSlug"
      (click)="onLinkActivated($event)"
    >
      <div>
        <div class="sl-public-link-title">{{ link().title }}</div>
        <p class="sl-public-link-meta">{{ link().subtitle }}</p>
        @if (link().scheduleLabel) {
          <p class="sl-public-link-meta" style="font-weight: 600; margin-top: 6px;">
            {{ link().scheduleLabel }}
          </p>
        }
      </div>
      <span class="sl-public-link-cta">{{ link().actionLabel }}</span>
    </a>
  `,
})
export class PublicLinkButtonComponent {
  readonly link = input.required<StandardLinkNode>();
  readonly linkClicked = output<LinkId>();

  onLinkActivated(event: MouseEvent): void {
    event.preventDefault();
    this.linkClicked.emit(this.link().id);
  }
}
