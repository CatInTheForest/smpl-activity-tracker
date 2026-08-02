import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Activity } from '../domain/schema';
import { DayDetailsModal } from './DayDetailsModal';

const activity: Activity = {
  id: 'a1',
  title: 'Reading python book',
  targetMinutesPerDay: 60,
  color: '#40c463',
  createdAt: '2026-01-01T00:00:00.000Z',
  generalNotes: '',
  entries: [
    { id: 'e1', date: '2026-03-10', timeOfDay: '09:00', minutes: 30, note: 'Morning chapter' },
    { id: 'e2', date: '2026-03-10', timeOfDay: '21:00', minutes: 45 },
    { id: 'e3', date: '2026-03-11', minutes: 10 },
  ],
};

function renderDay(overrides: Partial<Parameters<typeof DayDetailsModal>[0]> = {}) {
  const props = {
    activity,
    date: '2026-03-10',
    onAddEntry: vi.fn(),
    onEditEntry: vi.fn(),
    onDeleteEntry: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<DayDetailsModal {...props} />);
  return props;
}

describe('DayDetailsModal', () => {
  it('shows the date as the dialog title', () => {
    renderDay();
    expect(screen.getByRole('dialog', { name: /2026-03-10/ })).toBeInTheDocument();
  });

  it('summarises the day against the goal', () => {
    renderDay();
    expect(screen.getByText('1h 15m of 1h goal (125%)')).toBeInTheDocument();
  });

  it('lists only that day sessions, ordered by time', () => {
    renderDay();
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('09:00');
    expect(items[1]).toHaveTextContent('21:00');
  });

  it('shows a note when there is one', () => {
    renderDay();
    expect(screen.getByText('Morning chapter')).toBeInTheDocument();
  });

  it('shows an empty state for a day with no sessions', () => {
    renderDay({ date: '2026-03-12' });
    expect(screen.getByText(/nothing logged/i)).toBeInTheDocument();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('adds another session for this day', async () => {
    const props = renderDay();
    await userEvent.click(screen.getByRole('button', { name: /add session/i }));
    expect(props.onAddEntry).toHaveBeenCalledWith('2026-03-10');
  });

  it('edits a specific session', async () => {
    const props = renderDay();
    await userEvent.click(screen.getAllByRole('button', { name: /^edit session/i })[0]!);
    expect(props.onEditEntry).toHaveBeenCalledWith('e1');
  });

  it('requires confirmation before deleting a session', async () => {
    const props = renderDay();

    await userEvent.click(screen.getAllByRole('button', { name: /^delete session/i })[0]!);
    expect(props.onDeleteEntry).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    expect(props.onDeleteEntry).toHaveBeenCalledWith('e1');
  });

  it('keeps the session when deletion is cancelled', async () => {
    const props = renderDay();

    await userEvent.click(screen.getAllByRole('button', { name: /^delete session/i })[0]!);
    await userEvent.click(screen.getByRole('button', { name: /^cancel$/i }));

    expect(props.onDeleteEntry).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: /2026-03-10/ })).toBeInTheDocument();
  });

  it('renders notes as text, never as markup', () => {
    renderDay({
      activity: {
        ...activity,
        entries: [{ id: 'e1', date: '2026-03-10', minutes: 30, note: '<b>bold</b>' }],
      },
    });
    expect(screen.getByText('<b>bold</b>')).toBeInTheDocument();
    expect(document.querySelector('b')).toBeNull();
  });
});
