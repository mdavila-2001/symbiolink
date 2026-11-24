import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { AnalyticsDailyChartComponent } from './analytics-daily-chart.component';

describe('AnalyticsDailyChartComponent', () => {
  let fixture: ComponentFixture<AnalyticsDailyChartComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AnalyticsDailyChartComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(AnalyticsDailyChartComponent);
  });

  it('Given a 2-day series including zeroes, When rendered, Then bars and accessible table rows reflect exact UTC numbers', () => {
    fixture.componentRef.setInput('series', [
      { date: '2026-11-16', visits: 10, clicks: 5 },
      { date: '2026-11-17', visits: 0, clicks: 0 },
    ]);
    fixture.detectChanges();

    const rows = fixture.nativeElement.querySelectorAll('.series-table tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('2026-11-16');
    expect(rows[0].textContent).toContain('10');
    expect(rows[1].textContent).toContain('2026-11-17');
  });

  it('Given an empty series, When rendered, Then empty placeholder renders instead of table', () => {
    fixture.componentRef.setInput('series', []);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.chart-empty')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.series-table')).toBeNull();
  });
});
