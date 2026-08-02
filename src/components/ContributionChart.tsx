import { useMemo, type CSSProperties } from 'react';
import { WEEKDAY_LABELS, buildYearGrid } from '../domain/calendar';
import { intensityLevel, minutesByDate } from '../domain/intensity';
import type { Activity } from '../domain/schema';
import { formatDuration } from '../domain/time';
import './ContributionChart.css';

/** Carries the activity color into CSS, which mixes it against the theme's pad. */
type CellStyle = CSSProperties & { '--cell-color': string };

interface ContributionChartProps {
  activity: Activity;
  year: number;
  availableYears: number[];
  onYearChange: (year: number) => void;
  onSelectDay: (date: string) => void;
}

/** Weekday rows that get a visible label, matching the mockup. */
const LABELLED_WEEKDAYS = new Set([0, 2, 4]);

export function ContributionChart({
  activity,
  year,
  availableYears,
  onYearChange,
  onSelectDay,
}: ContributionChartProps) {
  const grid = useMemo(() => buildYearGrid(year), [year]);
  const totals = useMemo(() => minutesByDate(activity.entries), [activity.entries]);

  const activeDays = useMemo(() => {
    const prefix = `${year}-`;
    let count = 0;
    for (const [date, minutes] of totals) {
      if (date.startsWith(prefix) && minutes > 0) count += 1;
    }
    return count;
  }, [totals, year]);

  const earliestYear = availableYears[0] ?? year;
  const latestYear = availableYears.at(-1) ?? year;
  const goalLabel = formatDuration(activity.targetMinutesPerDay);

  return (
    <section className="chart-card" aria-label={`Activity chart for ${activity.title}`}>
      <header className="chart-header">
        <h2 className="chart-title">
          {activeDays} active {activeDays === 1 ? 'day' : 'days'} in {year}
        </h2>
        <div className="chart-year-nav">
          <button
            type="button"
            className="ghost chart-year-button"
            aria-label="Previous year"
            disabled={year <= earliestYear}
            onClick={() => onYearChange(year - 1)}
          >
            {'<'}
          </button>
          <span className="chart-year">{year}</span>
          <button
            type="button"
            className="ghost chart-year-button"
            aria-label="Next year"
            disabled={year >= latestYear}
            onClick={() => onYearChange(year + 1)}
          >
            {'>'}
          </button>
        </div>
      </header>

      <div className="chart-scroll">
        <div
          className="chart-months"
          style={{ gridTemplateColumns: `repeat(${grid.weeks.length}, 12px)` }}
        >
          {grid.monthLabels.map((month) => (
            <span
              key={month.label}
              className="chart-month"
              style={{ gridColumnStart: month.weekIndex + 1 }}
            >
              {month.label}
            </span>
          ))}
        </div>

        <div className="chart-body">
          <div className="chart-weekdays" aria-hidden="true">
            {WEEKDAY_LABELS.map((label, index) => (
              <span key={label} className="chart-weekday">
                {LABELLED_WEEKDAYS.has(index) ? label : ''}
              </span>
            ))}
          </div>

          <div
            className="chart-grid"
            style={{ gridTemplateColumns: `repeat(${grid.weeks.length}, 12px)` }}
          >
            {grid.weeks.map((week, weekIndex) =>
              week.map((cell, dayIndex) => {
                if (!cell) {
                  return (
                    <span
                      key={`pad-${weekIndex}-${dayIndex}`}
                      className="chart-cell chart-cell-pad"
                      aria-hidden="true"
                    />
                  );
                }

                const minutes = totals.get(cell.date) ?? 0;
                const level = intensityLevel(minutes, activity.targetMinutesPerDay);
                const description =
                  minutes > 0
                    ? `${cell.date}: ${formatDuration(minutes)} of ${goalLabel} goal`
                    : `${cell.date}: no time logged`;

                return (
                  <button
                    key={cell.date}
                    type="button"
                    className="chart-cell"
                    data-level={level}
                    style={{ '--cell-color': activity.color } as CellStyle}
                    title={description}
                    aria-label={description}
                    onClick={() => onSelectDay(cell.date)}
                  />
                );
              }),
            )}
          </div>
        </div>
      </div>

      <footer className="chart-footer">
        <span className="chart-goal">Daily goal: {goalLabel}</span>
        <div className="chart-legend">
          <span>Less</span>
          {([0, 1, 2, 3, 4] as const).map((level) => (
            <span
              key={level}
              className="chart-cell legend-cell"
              data-level={level}
              style={{ '--cell-color': activity.color } as CellStyle}
            />
          ))}
          <span>More</span>
        </div>
      </footer>
    </section>
  );
}
