import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { AnalyticsTopLinkDto } from '../../../../core/models/analytics-api.model';

const PERCENT_SCALE = 100;

export interface RankedLinkRow {
  readonly rank: number;
  readonly linkId: string;
  readonly title: string;
  readonly clicks: number;
  readonly sharePct: number;
}

@Component({
  selector: 'app-analytics-top-links',
  standalone: true,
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
    const denominator = Math.max(1, this.totalClicks());
    return this.topLinks().map((item, idx) => ({
      rank: idx + 1,
      linkId: item.linkId,
      title: titles[item.linkId] ?? `Enlace ${item.linkId.slice(0, 8)}`,
      clicks: item.clicks,
      sharePct:
        this.totalClicks() > 0 ? Math.round((item.clicks / denominator) * PERCENT_SCALE) : 0,
    }));
  });
}
