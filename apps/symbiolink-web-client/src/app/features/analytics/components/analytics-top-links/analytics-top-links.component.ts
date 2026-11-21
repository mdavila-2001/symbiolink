import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { AnalyticsTopLinkDto, ClickTargetType } from '../../../../core/models/analytics-api.model';
import { BadgeComponent } from '../../../../shared/components/atoms/badge/badge.component';

const PERCENT_SCALE = 100;

export interface RankedLinkRow {
  readonly rank: number;
  readonly linkId: string;
  readonly targetType: ClickTargetType;
  readonly title: string;
  readonly clicks: number;
  readonly sharePct: number;
  readonly barWidthPct: number;
}

@Component({
  selector: 'app-analytics-top-links',
  standalone: true,
  imports: [BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analytics-top-links.component.html',
  styleUrl: './analytics-top-links.component.css',
})
export class AnalyticsTopLinksComponent {
  readonly topLinks = input.required<readonly AnalyticsTopLinkDto[]>();
  readonly linkTitles = input<Readonly<Record<string, string>>>({});
  readonly totalClicks = input<number>(0);

  protected readonly rows = computed<readonly RankedLinkRow[]>(() => {
    const titles = this.linkTitles();
    const list = this.topLinks();
    const total = this.totalClicks();
    const maxClicks = Math.max(1, ...list.map((item) => item.clicks));
    const denominator = Math.max(1, total);
    return list.map((item, idx) => {
      const sharePct = total > 0 ? Math.round((item.clicks / denominator) * PERCENT_SCALE) : 0;
      const barWidthPct =
        total > 0
          ? sharePct
          : item.clicks > 0
            ? Math.round((item.clicks / maxClicks) * PERCENT_SCALE)
            : 0;
      return {
        rank: idx + 1,
        linkId: item.linkId,
        targetType: item.targetType === 'SOCIAL' ? 'SOCIAL' : 'LINK',
        title: titles[item.linkId] ?? `Enlace ${item.linkId.slice(0, 8)}`,
        clicks: item.clicks,
        sharePct,
        barWidthPct,
      };
    });
  });
}
