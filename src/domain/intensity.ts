import type { Entry } from './schema';

export type IntensityLevel = 0 | 1 | 2 | 3 | 4;

/** Total minutes logged per calendar day. Days with no entries are absent. */
export function minutesByDate(entries: Entry[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const entry of entries) {
    totals.set(entry.date, (totals.get(entry.date) ?? 0) + entry.minutes);
  }
  return totals;
}

/** Entries grouped by day, ordered by time of day; untimed entries go last. */
export function entriesByDate(entries: Entry[]): Map<string, Entry[]> {
  const grouped = new Map<string, Entry[]>();
  for (const entry of entries) {
    const bucket = grouped.get(entry.date);
    if (bucket) bucket.push(entry);
    else grouped.set(entry.date, [entry]);
  }

  for (const bucket of grouped.values()) {
    bucket.sort((left, right) =>
      (left.timeOfDay ?? '99:99').localeCompare(right.timeOfDay ?? '99:99'),
    );
  }

  return grouped;
}

/**
 * Chart shade for a day. Thresholds: <34% -> 1, <67% -> 2, <100% -> 3,
 * >=100% -> 4. Deliberately capped: exceeding the target does not darken
 * the cell further.
 */
export function intensityLevel(totalMinutes: number, targetMinutesPerDay: number): IntensityLevel {
  if (totalMinutes <= 0) return 0;
  if (targetMinutesPerDay <= 0) return 4;

  const percent = (totalMinutes / targetMinutesPerDay) * 100;
  if (percent < 34) return 1;
  if (percent < 67) return 2;
  if (percent < 100) return 3;
  return 4;
}

/** Uncapped completion percentage, for display in the day details popup. */
export function completionPercent(totalMinutes: number, targetMinutesPerDay: number): number {
  if (targetMinutesPerDay <= 0) return 0;
  return Math.round((totalMinutes / targetMinutesPerDay) * 100);
}

export function countActiveDays(entries: Entry[]): number {
  return minutesByDate(entries).size;
}
