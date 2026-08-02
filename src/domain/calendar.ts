import type { Activity } from './schema';

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export interface DayCell {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  /** 0 = Monday ... 6 = Sunday. */
  weekday: number;
}

export interface MonthLabel {
  label: string;
  /** Index of the week column where this month starts. */
  weekIndex: number;
}

export interface YearGrid {
  /** Columns of 7 rows (Mon..Sun). Nulls pad the first and last column. */
  weeks: (DayCell | null)[][];
  monthLabels: MonthLabel[];
}

/** Local-time YYYY-MM-DD. Never use toISOString() — it shifts by UTC offset. */
export function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayIso(): string {
  return formatDate(new Date());
}

/** Convert JS getDay() (0 = Sunday) to a Monday-first index. */
function mondayFirstWeekday(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function buildYearGrid(year: number): YearGrid {
  const weeks: (DayCell | null)[][] = [];
  const monthLabels: MonthLabel[] = [];

  const cursor = new Date(year, 0, 1);
  let week: (DayCell | null)[] = Array.from({ length: mondayFirstWeekday(cursor) }, () => null);
  let lastMonthLabelled = -1;

  while (cursor.getFullYear() === year) {
    const weekday = mondayFirstWeekday(cursor);
    const month = cursor.getMonth();

    if (month !== lastMonthLabelled) {
      monthLabels.push({ label: MONTH_LABELS[month]!, weekIndex: weeks.length });
      lastMonthLabelled = month;
    }

    week.push({ date: formatDate(cursor), weekday });

    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }

  return { weeks, monthLabels };
}

/** Years the user can navigate to: earliest data year through the current year. */
export function availableYears(activities: Activity[], today: Date): number[] {
  const currentYear = today.getFullYear();
  let earliest = currentYear;

  for (const activity of activities) {
    const createdYear = new Date(activity.createdAt).getFullYear();
    if (Number.isFinite(createdYear) && createdYear < earliest) earliest = createdYear;

    for (const entry of activity.entries) {
      const entryYear = Number.parseInt(entry.date.slice(0, 4), 10);
      if (Number.isFinite(entryYear) && entryYear < earliest) earliest = entryYear;
    }
  }

  const years: number[] = [];
  for (let year = earliest; year <= currentYear; year += 1) years.push(year);
  return years;
}
