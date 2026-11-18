import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { AnalyticsDailyPointDto } from '../../../../core/models/analytics-api.model';

const MAX_PERCENT = 100;
const MIN_SCALE_FLOOR = 1;

export interface DailyChartBar {
  readonly date: string;
  readonly shortDate: string;
  readonly visits: number;
  readonly clicks: number;
  readonly visitsPct: number;
  readonly clicksPct: number;
}

@Component({
  selector: 'app-analytics-daily-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analytics-daily-chart.component.html',
  styleUrl: './analytics-daily-chart.component.css',
})
export class AnalyticsDailyChartComponent {
  readonly series = input.required<readonly AnalyticsDailyPointDto[]>();

  protected readonly peakCount = computed<number>(() => {
    const values = this.series().flatMap((point) => [point.visits, point.clicks]);
    return Math.max(MIN_SCALE_FLOOR, ...values);
  });

  protected readonly bars = computed<readonly DailyChartBar[]>(() => {
    const scale = this.peakCount();
    return this.series().map((point) => ({
      date: point.date,
      shortDate: point.date.slice(5),
      visits: point.visits,
      clicks: point.clicks,
      visitsPct: Math.round((point.visits / scale) * MAX_PERCENT),
      clicksPct: Math.round((point.clicks / scale) * MAX_PERCENT),
    }));
  });
}
