import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type SourceIconSize = 'sm' | 'md' | 'lg';

const KNOWN_ICON_KEYS = new Set([
  'briefcase',
  'facebook',
  'github',
  'spotify',
  'behance',
  'youtube',
  'snapchat',
  'x',
  'instagram',
  'tiktok',
  'linkedin',
  'twitch',
  'whatsapp',
  'discord',
  'dribbble',
  'globe',
]);

@Component({
  selector: 'app-source-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './source-icon.component.html',
  styleUrl: './source-icon.component.css',
})
export class SourceIconComponent {
  readonly iconKey = input<string | null | undefined>('globe');
  readonly iconUrl = input<string | null | undefined>(null);
  readonly brandColor = input<string | null | undefined>(null);
  readonly label = input<string>('');
  readonly size = input<SourceIconSize>('md');

  protected readonly resolvedKey = computed<string>(() => {
    const raw = (this.iconKey() ?? 'globe').trim().toLowerCase();
    return KNOWN_ICON_KEYS.has(raw) ? raw : 'globe';
  });

  protected readonly safeIconUrl = computed<string | null>(() => {
    const url = this.iconUrl()?.trim() ?? '';
    return url.length > 0 ? url : null;
  });

  protected readonly tintStyle = computed<string | null>(() => {
    const color = this.brandColor()?.trim() ?? '';
    return /^#[0-9A-Fa-f]{6}$/.test(color) ? color : null;
  });
}
