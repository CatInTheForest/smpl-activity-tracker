import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Activity } from '../domain/schema';
import { ContributionChart } from './ContributionChart';

const activity: Activity = {
  id: 'a1',
  title: 'Reading python book',
  targetMinutesPerDay: 60,
  color: '#40c463',
  createdAt: '2026-01-01T00:00:00.000Z',
  generalNotes: '',
  entries: [
    { id: 'e1', date: '2026-03-10', minutes: 30 },
    { id: 'e2', date: '2026-03-10', minutes: 45 },
    { id: 'e3', date: '2026-05-02', minutes: 20 },
    { id: 'e4', date: '2025-11-11', minutes: 60 },
  ],
};

function renderChart(overrides: Partial<Parameters<typeof ContributionChart>[0]> = {}) {
  const props = {
    activity,
    year: 2026,
    availableYears: [2025, 2026],
    onYearChange: vi.fn(),
    onSelectDay: vi.fn(),
    ...overrides,
  };
  render(<ContributionChart {...props} />);
  return props;
}

describe('ContributionChart', () => {
  it('counts only the active days of the shown year', () => {
    renderChart();
    expect(screen.getByText('2 active days in 2026')).toBeInTheDocument();
  });

  it('renders one cell per day of the year', () => {
    renderChart();
    expect(screen.getAllByRole('button', { name: /^2026-/ })).toHaveLength(365);
  });

  it('labels every month', () => {
    renderChart();
    for (const month of ['Jan', 'Jun', 'Dec']) {
      expect(screen.getByText(month)).toBeInTheDocument();
    }
  });

  it('sums same-day entries into the cell tooltip', () => {
    renderChart();
    expect(screen.getByRole('button', { name: /^2026-03-10/ })).toHaveAttribute(
      'title',
      '2026-03-10: 1h 15m of 1h goal',
    );
  });

  it('describes an empty day as having no logged time', () => {
    renderChart();
    expect(screen.getByRole('button', { name: /^2026-03-11/ })).toHaveAttribute(
      'title',
      '2026-03-11: no time logged',
    );
  });

  it('marks a completed day at a higher intensity than a partial one', () => {
    renderChart();
    // The shade itself is mixed in CSS against the current theme's pad, so the
    // level and the activity color are what the component is responsible for.
    // The rendered colors are asserted in the functional suite, in a browser.
    const completed = screen.getByRole('button', { name: /^2026-03-10/ });
    const partial = screen.getByRole('button', { name: /^2026-05-02/ });
    const empty = screen.getByRole('button', { name: /^2026-03-11/ });

    expect(completed).toHaveAttribute('data-level', '4');
    expect(partial).toHaveAttribute('data-level', '1');
    expect(empty).toHaveAttribute('data-level', '0');
    expect(completed.style.getPropertyValue('--cell-color')).toBe('#40c463');
  });

  it('opens a day when its cell is clicked', async () => {
    const props = renderChart();
    await userEvent.click(screen.getByRole('button', { name: /^2026-03-10/ }));
    expect(props.onSelectDay).toHaveBeenCalledWith('2026-03-10');
  });

  it('navigates to the previous year', async () => {
    const props = renderChart();
    await userEvent.click(screen.getByRole('button', { name: /previous year/i }));
    expect(props.onYearChange).toHaveBeenCalledWith(2025);
  });

  it('disables navigation past the ends of the available range', () => {
    renderChart({ year: 2026, availableYears: [2025, 2026] });
    expect(screen.getByRole('button', { name: /next year/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /previous year/i })).toBeEnabled();
  });

  it('shows the intensity legend', () => {
    renderChart();
    expect(screen.getByText('Less')).toBeInTheDocument();
    expect(screen.getByText('More')).toBeInTheDocument();
  });
});
