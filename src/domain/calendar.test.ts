import { describe, expect, it } from 'vitest';
import type { Activity } from './schema';
import { WEEKDAY_LABELS, availableYears, buildYearGrid, formatDate, todayIso } from './calendar';

function makeActivity(overrides: Partial<Activity>): Activity {
  return {
    id: 'a1',
    title: 'Test',
    targetMinutesPerDay: 60,
    color: '#40c463',
    createdAt: '2024-06-01T00:00:00.000Z',
    generalNotes: '',
    entries: [],
    ...overrides,
  };
}

describe('formatDate', () => {
  it('formats using local date parts, not UTC', () => {
    // 23:30 local on Jan 1 must stay Jan 1 even in a positive UTC offset.
    expect(formatDate(new Date(2026, 0, 1, 23, 30))).toBe('2026-01-01');
    expect(formatDate(new Date(2026, 11, 31, 0, 5))).toBe('2026-12-31');
  });

  it('zero-pads month and day', () => {
    expect(formatDate(new Date(2026, 2, 7))).toBe('2026-03-07');
  });
});

describe('todayIso', () => {
  it('matches formatDate of the current date', () => {
    expect(todayIso()).toBe(formatDate(new Date()));
  });
});

describe('WEEKDAY_LABELS', () => {
  it('starts the week on Monday', () => {
    expect(WEEKDAY_LABELS).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  });
});

describe('buildYearGrid', () => {
  it('has 7 rows in every week column', () => {
    const { weeks } = buildYearGrid(2026);
    for (const week of weeks) expect(week).toHaveLength(7);
  });

  it('contains every day of a common year exactly once', () => {
    const dates = buildYearGrid(2026)
      .weeks.flat()
      .filter((cell): cell is NonNullable<typeof cell> => cell !== null)
      .map((cell) => cell.date);
    expect(dates).toHaveLength(365);
    expect(new Set(dates).size).toBe(365);
    expect(dates[0]).toBe('2026-01-01');
    expect(dates.at(-1)).toBe('2026-12-31');
  });

  it('contains 366 days in a leap year', () => {
    const dates = buildYearGrid(2024)
      .weeks.flat()
      .filter((cell): cell is NonNullable<typeof cell> => cell !== null);
    expect(dates).toHaveLength(366);
  });

  it('pads with nulls before the first day of the year', () => {
    // 2026-01-01 is a Thursday, so weekday index 3 -> three leading nulls.
    const firstWeek = buildYearGrid(2026).weeks[0]!;
    expect(firstWeek.slice(0, 3)).toEqual([null, null, null]);
    expect(firstWeek[3]).toEqual({ date: '2026-01-01', weekday: 3 });
  });

  it('produces 12 month labels in order', () => {
    const { monthLabels } = buildYearGrid(2026);
    expect(monthLabels).toHaveLength(12);
    expect(monthLabels[0]?.label).toBe('Jan');
    expect(monthLabels.at(-1)?.label).toBe('Dec');
    const indexes = monthLabels.map((month) => month.weekIndex);
    expect([...indexes].sort((a, b) => a - b)).toEqual(indexes);
  });
});

describe('availableYears', () => {
  const today = new Date(2026, 5, 15);

  it('returns just the current year when there is no data', () => {
    expect(availableYears([], today)).toEqual([2026]);
  });

  it('spans from the earliest entry year to the current year', () => {
    const activity = makeActivity({
      createdAt: '2024-06-01T00:00:00.000Z',
      entries: [
        { id: 'e1', date: '2024-03-02', minutes: 30 },
        { id: 'e2', date: '2025-08-09', minutes: 30 },
      ],
    });
    expect(availableYears([activity], today)).toEqual([2024, 2025, 2026]);
  });

  it('falls back to the activity creation year when it has no entries', () => {
    const activity = makeActivity({ createdAt: '2025-02-01T00:00:00.000Z', entries: [] });
    expect(availableYears([activity], today)).toEqual([2025, 2026]);
  });

  it('never returns years beyond the current one', () => {
    const activity = makeActivity({
      createdAt: '2026-01-01T00:00:00.000Z',
      entries: [{ id: 'e1', date: '2030-01-01', minutes: 30 }],
    });
    expect(availableYears([activity], today).at(-1)).toBe(2026);
  });
});
