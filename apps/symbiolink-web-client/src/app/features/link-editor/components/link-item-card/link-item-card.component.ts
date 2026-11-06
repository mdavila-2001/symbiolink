import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  BioLinkNode,
  LinkId,
  MediaEmbedNode,
  SocialGroupNode,
  StandardLinkNode,
} from '../../../core/models/bio-link.model';

@Component({
  selector: 'app-link-item-card',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <article
      style="
        min-height: 63px;
        padding: 14px 16px;
        border-radius: var(--sl-radius-sm);
        background-color: var(--sl-color-surface-subtle);
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      "
    >
      <div style="flex: 1 1 280px;">
        <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px;">
          <h3 style="font-size: 0.9375rem; font-weight: 600; color: var(--sl-color-ink);">
            {{ node().title }}
          </h3>
          @if (node().isActive) {
            <span class="sl-chip sl-chip-success">Visible</span>
          } @else {
            <span class="sl-chip sl-chip-warning">Pausado</span>
          }
          @if (scheduleBadge(); as badgeText) {
            <span class="sl-chip sl-chip-accent">{{ badgeText }}</span>
          }
        </div>

        @if (standardLink(); as linkItem) {
          <p style="font-size: 0.8125rem; color: var(--sl-color-ink-secondary); margin-top: 4px;">
            {{ linkItem.subtitle }} · Redirección {{ linkItem.redirectSlug }} ·
            <span class="sl-tabular">{{ linkItem.clicksCount }} clics registrados</span>
          </p>
        }

        @if (node().kind === 'SECTION') {
          <p style="font-size: 0.8125rem; color: var(--sl-color-ink-secondary); margin-top: 4px;">
            Divisor de sección temática en la fachada pública
          </p>
        }

        @if (mediaEmbed(); as mediaItem) {
          <p style="font-size: 0.8125rem; color: var(--sl-color-ink-secondary); margin-top: 4px;">
            {{ mediaItem.episodeLabel }} · {{ mediaItem.durationLabel }}
          </p>
        }

        @if (socialGroup(); as socialItem) {
          <p style="font-size: 0.8125rem; color: var(--sl-color-ink-secondary); margin-top: 4px;">
            Grupo de canales verificados ({{ socialItem.channels.length }} destinos activos)
          </p>
        }
      </div>

      <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 6px;">
        <button
          type="button"
          class="sl-btn sl-btn-secondary"
          style="min-height: 32px; padding: 4px 10px;"
          [disabled]="isFirst()"
          [attr.aria-label]="'Subir posición de ' + node().title"
          (click)="requestMoveUp()"
        >
          Subir
        </button>
        <button
          type="button"
          class="sl-btn sl-btn-secondary"
          style="min-height: 32px; padding: 4px 10px;"
          [disabled]="isLast()"
          [attr.aria-label]="'Bajar posición de ' + node().title"
          (click)="requestMoveDown()"
        >
          Bajar
        </button>
        @if (node().isActive) {
          <button
            type="button"
            class="sl-btn sl-btn-secondary"
            style="min-height: 32px; padding: 4px 10px;"
            (click)="requestDeactivation()"
          >
            Pausar
          </button>
        } @else {
          <button
            type="button"
            class="sl-btn sl-btn-secondary"
            style="min-height: 32px; padding: 4px 10px;"
            (click)="requestActivation()"
          >
            Activar
          </button>
        }
        <button
          type="button"
          class="sl-btn sl-btn-danger"
          style="min-height: 32px; padding: 4px 10px;"
          [attr.aria-label]="'Eliminar ' + node().title"
          (click)="requestDelete()"
        >
          Eliminar
        </button>
      </div>
    </article>
  `,
})
export class LinkItemCardComponent {
  readonly node = input.required<BioLinkNode>();
  readonly isFirst = input<boolean>(false);
  readonly isLast = input<boolean>(false);

  readonly moveUpRequested = output<LinkId>();
  readonly moveDownRequested = output<LinkId>();
  readonly activationRequested = output<LinkId>();
  readonly deactivationRequested = output<LinkId>();
  readonly deleteRequested = output<LinkId>();

  readonly standardLink = computed<StandardLinkNode | undefined>(() => {
    const current = this.node();
    return current.kind === 'LINK' ? current : undefined;
  });

  readonly scheduleBadge = computed<string | undefined>(() => this.standardLink()?.scheduleLabel);

  readonly mediaEmbed = computed<MediaEmbedNode | undefined>(() => {
    const current = this.node();
    return current.kind === 'MEDIA_EMBED' ? current : undefined;
  });

  readonly socialGroup = computed<SocialGroupNode | undefined>(() => {
    const current = this.node();
    return current.kind === 'SOCIAL_GROUP' ? current : undefined;
  });

  requestMoveUp(): void {
    this.moveUpRequested.emit(this.node().id);
  }

  requestMoveDown(): void {
    this.moveDownRequested.emit(this.node().id);
  }

  requestActivation(): void {
    this.activationRequested.emit(this.node().id);
  }

  requestDeactivation(): void {
    this.deactivationRequested.emit(this.node().id);
  }

  requestDelete(): void {
    this.deleteRequested.emit(this.node().id);
  }
}
