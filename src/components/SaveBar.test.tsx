import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyAppData } from '../domain/schema';
import { AppProvider, useApp } from '../state/AppContext';
import type { StorageAdapter } from '../storage/types';
import { SaveBar } from './SaveBar';

function fakeAdapter(overrides: Partial<StorageAdapter> = {}): StorageAdapter {
  return {
    mode: 'download-upload',
    isAutosaveCapable: false,
    tryRestore: vi.fn(async () => ({
      status: 'ready' as const,
      data: createEmptyAppData('Alex'),
      fileName: 'my-dreams.json',
      fromCache: false,
    })),
    grantPermission: vi.fn(async () => createEmptyAppData('Alex')),
    createNew: vi.fn(async () => ({ data: createEmptyAppData('Alex'), fileName: 'f.json' })),
    openExisting: vi.fn(async () => ({ data: createEmptyAppData('Alex'), fileName: 'f.json' })),
    save: vi.fn(async () => undefined),
    ...overrides,
  };
}

function Harness() {
  const { dispatch } = useApp();
  return (
    <>
      <SaveBar />
      <button
        type="button"
        onClick={() =>
          dispatch({
            type: 'ADD_ACTIVITY',
            activity: {
              id: 'a1',
              title: 'Guitar',
              targetMinutesPerDay: 60,
              color: '#40c463',
              createdAt: '2026-01-01T00:00:00.000Z',
              generalNotes: '',
              entries: [],
            },
          })
        }
      >
        change something
      </button>
    </>
  );
}

function renderBar(adapter = fakeAdapter()) {
  render(
    <AppProvider adapter={adapter}>
      <Harness />
    </AppProvider>,
  );
  return adapter;
}

describe('SaveBar without autosave', () => {
  it('names the open file', async () => {
    renderBar();
    expect(await screen.findByText(/my-dreams\.json/)).toBeInTheDocument();
  });

  it('disables saving until something changes', async () => {
    renderBar();
    expect(await screen.findByRole('button', { name: /save file/i })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: /change something/i }));

    expect(screen.getByRole('button', { name: /save file/i })).toBeEnabled();
  });

  it('warns about unsaved changes', async () => {
    renderBar();
    await screen.findByRole('button', { name: /save file/i });

    await userEvent.click(screen.getByRole('button', { name: /change something/i }));

    expect(screen.getByText(/unsaved changes/i)).toBeInTheDocument();
  });

  it('saves on demand', async () => {
    const adapter = renderBar();
    await screen.findByRole('button', { name: /save file/i });

    await userEvent.click(screen.getByRole('button', { name: /change something/i }));
    await userEvent.click(screen.getByRole('button', { name: /save file/i }));

    await waitFor(() => expect(adapter.save).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/^saved$/i)).toBeInTheDocument();
  });

  it('reports a failed save', async () => {
    const adapter = renderBar(
      fakeAdapter({
        save: vi.fn(async () => {
          throw new Error('nope');
        }),
      }),
    );
    await screen.findByRole('button', { name: /save file/i });

    await userEvent.click(screen.getByRole('button', { name: /change something/i }));
    await userEvent.click(screen.getByRole('button', { name: /save file/i }));

    await waitFor(() => expect(adapter.save).toHaveBeenCalled());
    expect(await screen.findByText(/could not be saved/i)).toBeInTheDocument();
  });
});

describe('SaveBar with autosave', () => {
  it('says changes save automatically and offers no manual button', async () => {
    renderBar(fakeAdapter({ mode: 'fs-access', isAutosaveCapable: true }));

    expect(await screen.findByText(/saved automatically/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save file/i })).not.toBeInTheDocument();
  });
});
