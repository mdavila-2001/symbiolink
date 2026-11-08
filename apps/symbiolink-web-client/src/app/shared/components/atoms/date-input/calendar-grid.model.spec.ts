import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  addDays,
  buildMonthGrid,
  currentIsoDate,
  formatIsoDate,
  parseIsoDate,
  weekdayHeaders,
} from './calendar-grid.model';

const NOVEMBER = 10;
const DECEMBER = 11;

describe('buildMonthGrid', () => {
  it('Given any month, When built, Then it has 6 weeks of 7 days', () => {
    const grid = buildMonthGrid(2026, NOVEMBER);

    expect(grid).toHaveLength(6);
    for (const week of grid) {
      expect(week).toHaveLength(7);
    }
  });

  it('Given November 2026 (starts on a Sunday), When built, Then the first cell is 2026-11-01 in the month', () => {
    const first = buildMonthGrid(2026, NOVEMBER)[0][0];

    expect(first.iso).toBe('2026-11-01');
    expect(first.inCurrentMonth).toBe(true);
  });

  it('Given December 2026 (starts on a Tuesday), When built, Then the week begins on Sunday 2026-11-29', () => {
    const week = buildMonthGrid(2026, DECEMBER)[0];

    expect(week[0]).toMatchObject({ iso: '2026-11-29', inCurrentMonth: false });
    expect(week[2]).toMatchObject({ iso: '2026-12-01', inCurrentMonth: true });
  });

  it.each([2024, 2025, 2026])(
    'Given every month of %i, When built, Then each week starts on a Sunday',
    (year) => {
      for (let month = 0; month < 12; month += 1) {
        for (const week of buildMonthGrid(year, month)) {
          const parsed = parseIsoDate(week[0].iso);
          const weekday = new Date(
            Date.UTC(parsed?.year ?? 0, (parsed?.month ?? 1) - 1, parsed?.day),
          ).getUTCDay();
          expect(weekday).toBe(0);
        }
      }
    },
  );
});

describe('addDays', () => {
  it.each([
    ['2026-02-28', 1, '2026-03-01'],
    ['2024-02-28', 1, '2024-02-29'],
    ['2026-01-01', -1, '2025-12-31'],
    ['2026-11-06', 7, '2026-11-13'],
  ])('Given %s and %i days, When added, Then it is %s', (iso, days, expected) => {
    expect(addDays(iso, days)).toBe(expected);
  });
});

describe('parseIsoDate and formatIsoDate', () => {
  it('Given a valid ISO date, When parsed, Then it returns its parts', () => {
    expect(parseIsoDate('1990-07-15')).toEqual({ year: 1990, month: 7, day: 15 });
  });

  it.each(['2026-13-40', '2026-02-30', 'hola', '', '2026-1-1'])(
    'Given "%s", When parsed, Then it is undefined',
    (iso) => {
      expect(parseIsoDate(iso)).toBeUndefined();
    },
  );

  it('Given date parts, When formatted, Then they are zero padded', () => {
    expect(formatIsoDate({ year: 2026, month: 3, day: 5 })).toBe('2026-03-05');
  });
});

describe('weekdayHeaders', () => {
  it('Given the Spanish locale, When built, Then there are 7 headers starting at Sunday', () => {
    const headers = weekdayHeaders('es');

    expect(headers).toHaveLength(7);
    expect(headers[0]).toBe('dom');
    expect(headers[6]).toBe('sáb');
  });
});

describe('currentIsoDate', () => {
  afterEach(() => vi.useRealTimers());

  it('Given a local time of 23:30, When read, Then it uses the local day and not the UTC one', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 6, 23, 30));

    expect(currentIsoDate()).toBe('2026-11-06');
  });
});
