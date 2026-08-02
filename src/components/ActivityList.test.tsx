import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Activity } from '../domain/schema';
import { ActivityList } from './ActivityList';

const activities: Activity[] = [
  {
    id: 'a1',
    title: 'Reading python book',
    targetMinutesPerDay: 60,
    color: '#40c463',
    createdAt: '2026-01-01T00:00:00.000Z',
    generalNotes: '',
    entries: [],
  },
  {
    id: 'a2',
    title: 'Learning guitar',
    targetMinutesPerDay: 30,
    color: '#4dabf7',
    createdAt: '2026-01-02T00:00:00.000Z',
    generalNotes: '',
    entries: [],
  },
];

function renderList(overrides: Partial<Parameters<typeof ActivityList>[0]> = {}) {
  const props = {
    activities,
    selectedId: 'a1' as string | null,
    onSelect: vi.fn(),
    onEdit: vi.fn(),
    onAdd: vi.fn(),
    ...overrides,
  };
  render(<ActivityList {...props} />);
  return props;
}

describe('ActivityList', () => {
  it('renders every activity title', () => {
    renderList();
    expect(screen.getByRole('button', { name: /^reading python book$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^learning guitar$/i })).toBeInTheDocument();
  });

  it('marks the selected activity for assistive technology', () => {
    renderList();
    expect(screen.getByRole('button', { name: /^reading python book$/i })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(screen.getByRole('button', { name: /^learning guitar$/i })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('selects an activity on click', async () => {
    const props = renderList();
    await userEvent.click(screen.getByRole('button', { name: /^learning guitar$/i }));
    expect(props.onSelect).toHaveBeenCalledWith('a2');
  });

  it('edits an activity without changing the selection', async () => {
    const props = renderList();
    await userEvent.click(screen.getByRole('button', { name: /edit learning guitar/i }));
    expect(props.onEdit).toHaveBeenCalledWith('a2');
    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it('adds a new activity from the header button', async () => {
    const props = renderList();
    await userEvent.click(screen.getByRole('button', { name: /add activity/i }));
    expect(props.onAdd).toHaveBeenCalledTimes(1);
  });

  it('renders no rows without activities, leaving the empty state to its owner', () => {
    renderList({ activities: [], selectedId: null });
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Add activity' })).toBeInTheDocument();
  });

  it('renders titles as text, never as markup', () => {
    renderList({
      activities: [{ ...activities[0]!, title: '<img src=x onerror=alert(1)>' }],
      selectedId: 'a1',
    });
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });
});
