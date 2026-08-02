import { describe, expect, it } from 'vitest';
import type { Entry } from './schema';
import {
  completionPercent,
  countActiveDays,
  entriesByDate,
  intensityLevel,
  minutesByDate,
} from './intensity';

const entries: Entry[] = [
  { id: 'e1', date: '2026-01-05', minutes: 30, timeOfDay: '09:00' },
  { id: 'e2', date: '2026-01-05', minutes: 45, timeOfDay: '20:00' },
  { id: 'e3', date: '2026-01-07', minutes: 60 },
];

describe('minutesByDate', () => {
  it('sums multiple entries logged on the same day', () => {
    expect(minutesByDate(entries).get('2026-01-05')).toBe(75);
  });

  it('keeps separate days separate', () => {
    expect(minutesByDate(entries).get('2026-01-07')).toBe(60);
  });

  it('has no key for a day with no entries', () => {
    expect(minutesByDate(entries).has('2026-01-06')).toBe(false);
  });

  it('returns an empty map for no entries', () => {
    expect(minutesByDate([]).size).toBe(0);
  });
});

describe('entriesByDate', () => {
  it('groups entries by day preserving all of them', () => {
    expect(entriesByDate(entries).get('2026-01-05')).toHaveLength(2);
    expect(entriesByDate(entries).get('2026-01-07')).toHaveLength(1);
  });

  it('sorts entries within a day by time, untimed entries last', () => {
    const mixed: Entry[] = [
      { id: 'a', date: '2026-01-05', minutes: 10 },
      { id: 'b', date: '2026-01-05', minutes: 10, timeOfDay: '20:00' },
      { id: 'c', date: '2026-01-05', minutes: 10, timeOfDay: '08:00' },
    ];
    expect(entriesByDate(mixed).get('2026-01-05')?.map((entry) => entry.id)).toEqual([
      'c',
      'b',
      'a',
    ]);
  });
});

describe('intensityLevel', () => {
  it('is 0 when nothing was logged', () => {
    expect(intensityLevel(0, 60)).toBe(0);
  });

  it('is 1 below 34 percent', () => {
    expect(intensityLevel(1, 60)).toBe(1);
    expect(intensityLevel(20, 60)).toBe(1);
  });

  it('is 2 from 34 to under 67 percent', () => {
    expect(intensityLevel(21, 60)).toBe(2);
    expect(intensityLevel(39, 60)).toBe(2);
  });

  it('is 3 from 67 to under 100 percent', () => {
    expect(intensityLevel(41, 60)).toBe(3);
    expect(intensityLevel(59, 60)).toBe(3);
  });

  it('is 4 at exactly the target', () => {
    expect(intensityLevel(60, 60)).toBe(4);
  });

  it('caps at 4 when the target is exceeded', () => {
    expect(intensityLevel(600, 60)).toBe(4);
  });

  it('treats a non-positive target as fully met when any time is logged', () => {
    expect(intensityLevel(10, 0)).toBe(4);
    expect(intensityLevel(0, 0)).toBe(0);
  });
});

describe('completionPercent', () => {
  it('rounds to a whole percent', () => {
    expect(completionPercent(30, 60)).toBe(50);
    expect(completionPercent(20, 60)).toBe(33);
  });

  it('is not capped, so overachievement stays visible', () => {
    expect(completionPercent(120, 60)).toBe(200);
  });

  it('is 0 for a non-positive target', () => {
    expect(completionPercent(30, 0)).toBe(0);
  });
});

describe('countActiveDays', () => {
  it('counts distinct days with logged time', () => {
    expect(countActiveDays(entries)).toBe(2);
    expect(countActiveDays([])).toBe(0);
  });
});
