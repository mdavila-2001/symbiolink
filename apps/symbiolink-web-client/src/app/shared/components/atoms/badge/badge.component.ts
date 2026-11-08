import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { Tone } from '../atoms.model';

const MAX_BADGE_COUNT = 99;
const OVERFLOW_SUFFIX = '+';

export function formatBadgeCount(count: number | undefined): string {
  if (count === undefined) {
    return '';
  }
  return count > MAX_BADGE_COUNT ? `${MAX_BADGE_COUNT}${OVERFLOW_SUFFIX}` : String(count);
}

@Component({
  selector: 'app-badge',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './badge.component.html',
  styleUrl: './badge.component.css',
})
export class BadgeComponent {
  readonly tone = input<Tone>('neutral');
  readonly count = input<number | undefined>();
  readonly label = input<string>('');

  protected readonly text = computed(() =>
    this.label().length > 0 ? this.label() : formatBadgeCount(this.count()),
  );
}
