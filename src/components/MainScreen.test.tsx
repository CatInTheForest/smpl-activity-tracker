import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { todayIso } from '../domain/calendar';
import type { Activity, AppData } from '../domain/schema';
import { createEmptyAppData } from '../domain/schema';
import { AppProvider } from '../state/AppContext';
import type { StorageAdapter } from '../storage/types';
import { MainScreen } from './MainScreen';

const guitar: Activity = {
  id: 'a1',
  title: 'Learning guitar',
  targetMinutesPerDay: 60,
  color: '#40c463',
  createdAt: '2026-01-01T00:00:00.000Z',
  generalNotes: 'Practice scales',
  entries: [{ id: 'e1', date: todayIso(), timeOfDay: '09:00', minutes: 30, note: 'Warm-up' }],
};

function adapterWith(data: AppData): StorageAdapter {
  return {
    mode: 'fs-access',
    isAutosaveCapable: true,
    tryRestore: vi.fn(async () => ({
      status: 'ready' as const,
      data,
      fileName: 'my-dreams.json',
      fromCache: false,
    })),
    grantPermission: vi.fn(async () => data),
    createNew: vi.fn(async () => ({ data, fileName: 'my-dreams.json' })),
    openExisting: vi.fn(async () => ({ data, fileName: 'my-dreams.json' })),
    save: vi.fn(async () => undefined),
  };
}

async function renderMain(activities: Activity[] = [guitar]) {
  const data: AppData = { ...createEmptyAppData('Alex'), activities };
  const adapter = adapterWith(data);
  render(
    <AppProvider adapter={adapter}>
      <MainScreen />
    </AppProvider>,
  );
  await screen.findByRole('heading', { name: /your activities/i });
  return adapter;
}

describe('layout', () => {
  it('shows the selected activity chart and notes', async () => {
    await renderMain();

    expect(screen.getByLabelText(/activity chart for learning guitar/i)).toBeInTheDocument();
    expect(screen.getByText('Practice scales')).toBeInTheDocument();
  });

  it('switches the chart and notes when another activity is selected', async () => {
    const spanish: Activity = {
      ...guitar,
      id: 'a2',
      title: 'Learning Spanish',
      generalNotes: 'Duolingo streak',
      entries: [],
    };
    await renderMain([guitar, spanish]);

    await userEvent.click(screen.getByRole('button', { name: /^learning spanish$/i }));

    expect(screen.getByLabelText(/activity chart for learning spanish/i)).toBeInTheDocument();
    expect(screen.getByText('Duolingo streak')).toBeInTheDocument();
  });

  it('prompts to add an activity when there are none', async () => {
    const data: AppData = createEmptyAppData('Alex');
    render(
      <AppProvider adapter={adapterWith(data)}>
        <MainScreen />
      </AppProvider>,
    );

    expect(await screen.findByText(/track your first activity/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/activity chart/i)).not.toBeInTheDocument();
  });
});

describe('activity management', () => {
  it('adds an activity and selects it', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: /add activity/i }));
    await userEvent.type(screen.getByLabelText(/title/i), 'Learning Spanish');

    // The list's "+" button is also labelled "Add activity", so scope to the dialog.
    const dialog = screen.getByRole('dialog', { name: /add activity/i });
    await userEvent.click(within(dialog).getByRole('button', { name: /^add activity$/i }));

    await waitFor(() =>
      expect(screen.getByLabelText(/activity chart for learning spanish/i)).toBeInTheDocument(),
    );
  });

  it('edits an activity title', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: /edit learning guitar/i }));
    await userEvent.clear(screen.getByLabelText(/title/i));
    await userEvent.type(screen.getByLabelText(/title/i), 'Classical guitar');
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /^classical guitar$/i })).toBeInTheDocument(),
    );
  });

  it('deletes an activity after confirmation', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: /edit learning guitar/i }));
    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    await userEvent.click(screen.getByRole('button', { name: /delete activity/i }));

    await waitFor(() => expect(screen.getByText(/track your first activity/i)).toBeInTheDocument());
  });
});

describe('logging activity', () => {
  it('logs a session from the main button and reflects it in the chart', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: 'Log time' }));
    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.type(screen.getByLabelText(/minutes spent/i), '45');
    await userEvent.click(screen.getByRole('button', { name: /add session/i }));

    // 30 existing + 45 new = 1h 15m against a 1h goal.
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: new RegExp(`^${todayIso()}: 1h 15m`) }),
      ).toBeInTheDocument(),
    );
  });

  it('opens the day details from a chart cell', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${todayIso()}`) }));

    const dialog = await screen.findByRole('dialog', { name: todayIso() });
    expect(within(dialog).getByText('Warm-up')).toBeInTheDocument();
  });

  it('edits a session from the day details', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${todayIso()}`) }));
    await userEvent.click(screen.getByRole('button', { name: /^edit session/i }));

    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.type(screen.getByLabelText(/minutes spent/i), '50');
    await userEvent.click(screen.getByRole('button', { name: /save session/i }));

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: new RegExp(`^${todayIso()}: 50m`) }),
      ).toBeInTheDocument(),
    );
  });

  it('deletes a session from the day details', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${todayIso()}`) }));
    await userEvent.click(screen.getByRole('button', { name: /^delete session/i }));
    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: new RegExp(`^${todayIso()}: no time logged`) }),
      ).toBeInTheDocument(),
    );
  });

  it('prefills the date when adding a session from a specific day', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${todayIso()}`) }));
    await userEvent.click(screen.getByRole('button', { name: /add session/i }));

    expect(screen.getByLabelText(/^date$/i)).toHaveValue(todayIso());
  });
});

describe('notes', () => {
  it('keeps edits to the general notes', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: /edit notes/i }));
    await userEvent.type(screen.getByLabelText(/general notes/i), ' daily');

    expect(screen.getByLabelText(/general notes/i)).toHaveValue('Practice scales daily');
  });
});
