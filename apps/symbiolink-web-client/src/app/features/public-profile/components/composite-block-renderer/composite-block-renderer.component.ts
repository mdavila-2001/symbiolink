import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  BioLinkNode,
  LinkId,
  MediaEmbedNode,
  SocialGroupNode,
  StandardLinkNode,
} from '../../../core/models/bio-link.model';
import { PublicLinkButtonComponent } from '../../../shared/components/molecules/public-link-button/public-link-button.component';

@Component({
  selector: 'app-composite-block-renderer',
  standalone: true,
  imports: [PublicLinkButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sectionTitle(); as headingText) {
      <section class="sl-public-section sl-motion-item">
        <h2 class="sl-public-section-heading">{{ headingText }}</h2>
      </section>
    }

    @if (linkNode(); as linkItem) {
      <app-public-link-button
        class="sl-motion-item sl-motion-delay-1"
        [href]="linkItem.redirectSlug"
        [title]="linkItem.title"
        [subtitle]="linkItem.subtitle"
        [meta]="linkItem.scheduleLabel ?? ''"
        [actionLabel]="linkItem.actionLabel"
      />
    }

    @if (mediaNode(); as mediaItem) {
      <section class="sl-public-section sl-motion-item sl-motion-delay-2">
        <h2 class="sl-public-section-heading">{{ mediaItem.title }}</h2>
        <div
          style="
            padding: 20px;
            border-radius: var(--theme-card-radius);
            background-color: var(--theme-card-bg);
            color: var(--theme-card-ink);
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
          "
        >
          <div>
            <p style="font-size: 1rem; font-weight: 600;">{{ mediaItem.episodeLabel }}</p>
            <p style="font-size: 0.9375rem; margin-top: 4px; opacity: 0.85;">
              {{ mediaItem.durationLabel }} ·
              {{ isPlayingAudio() ? 'Reproduciendo adelanto técnico' : 'Listo para reproducir' }}
            </p>
          </div>
          <button
            type="button"
            class="sl-public-link-cta"
            style="border: 0; cursor: pointer;"
            [attr.aria-pressed]="isPlayingAudio()"
            (click)="toggleAudioPreview()"
          >
            {{ isPlayingAudio() ? 'Pausar audio' : 'Escuchar adelanto' }}
          </button>
        </div>
      </section>
    }

    @if (socialNode(); as socialItem) {
      <section class="sl-public-section sl-motion-item sl-motion-delay-3">
        <h2 class="sl-public-section-heading">{{ socialItem.title }}</h2>
        <div style="display: flex; flex-wrap: wrap; gap: 12px;">
          @for (channel of socialItem.channels; track channel.platformName) {
            <a
              [href]="channel.redirectSlug"
              class="sl-public-link-row"
              style="flex: 1 1 150px; min-height: 48px; padding: 12px 16px;"
              (click)="onSocialChannelClick($event)"
            >
              <span style="font-size: 0.9375rem; font-weight: 600;">{{ channel.platformName }}</span>
              <span style="font-size: 0.875rem; opacity: 0.82;">Abrir</span>
            </a>
          }
        </div>
      </section>
    }
  `,
})
export class CompositeBlockRendererComponent {
  readonly node = input.required<BioLinkNode>();
  readonly linkActivated = output<LinkId>();

  readonly isPlayingAudio = signal<boolean>(false);

  readonly sectionTitle = computed<string | undefined>(() => {
    const current = this.node();
    return current.kind === 'SECTION' ? current.title : undefined;
  });

  readonly linkNode = computed<StandardLinkNode | undefined>(() => {
    const current = this.node();
    return current.kind === 'LINK' ? current : undefined;
  });

  readonly mediaNode = computed<MediaEmbedNode | undefined>(() => {
    const current = this.node();
    return current.kind === 'MEDIA_EMBED' ? current : undefined;
  });

  readonly socialNode = computed<SocialGroupNode | undefined>(() => {
    const current = this.node();
    return current.kind === 'SOCIAL_GROUP' ? current : undefined;
  });

  toggleAudioPreview(): void {
    this.isPlayingAudio.update((current) => !current);
  }

  onSocialChannelClick(event: MouseEvent): void {
    event.preventDefault();
    this.linkActivated.emit(this.node().id);
  }
}
