import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyAppData, serializeAppData } from '../domain/schema';
import type { RestoreResult, StorageAdapter } from '../storage/types';
import { AppProvider, useApp } from './AppContext';

function fakeAdapter(overrides: Partial<StorageAdapter> = {}): StorageAdapter {
  return {
    mode: 'fs-access',
    isAutosaveCapable: true,
    tryRestore: vi.fn(async (): Promise<RestoreResult> => ({ status: 'none' })),
    grantPermission: vi.fn(async () => createEmptyAppData('Alex')),
    createNew: vi.fn(async (profileName: string) => ({
      data: createEmptyAppData(profileName),
      fileName: 'activity-tracker.json',
    })),
    openExisting: vi.fn(async () => ({ data: createEmptyAppData('Bo'), fileName: 'bo.json' })),
    save: vi.fn(async () => undefined),
    ...overrides,
  };
}

function Probe() {
  const { state, saveStatus, startNewProfile, dispatch } = useApp();
  return (
    <div>
      <span data-testid="status">{state.status}</span>
      <span data-testid="profile">{state.data?.profileName ?? '-'}</span>
      <span data-testid="dirty">{String(state.dirty)}</span>
      <span data-testid="save-status">{saveStatus}</span>
      <span data-testid="error">{state.errorMessage ?? '-'}</span>
      <button type="button" onClick={() => void startNewProfile('Alex')}>
        create
      </button>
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
        add
      </button>
    </div>
  );
}

function renderWithAdapter(adapter: StorageAdapter) {
  return render(
    <AppProvider adapter={adapter}>
      <Probe />
    </AppProvider>,
  );
}

beforeEach(() => {
  vi.useRealTimers();
});

describe('bootstrap', () => {
  it('shows onboarding when there is nothing to restore', async () => {
    renderWithAdapter(fakeAdapter());
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));
  });

  it('loads data straight away when the file is readable', async () => {
    const adapter = fakeAdapter({
      tryRestore: vi.fn(async () => ({
        status: 'ready' as const,
        data: createEmptyAppData('Alex'),
        fileName: 'f.json',
        fromCache: false,
      })),
    });

    renderWithAdapter(adapter);

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));
    expect(screen.getByTestId('profile')).toHaveTextContent('Alex');
  });

  it('asks for permission when access was revoked', async () => {
    const adapter = fakeAdapter({
      tryRestore: vi.fn(async () => ({ status: 'needs-permission' as const, fileName: 'f.json' })),
    });

    renderWithAdapter(adapter);

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('needs-permission'));
  });

  it('offers a recovery choice when data came from the local cache', async () => {
    const adapter = fakeAdapter({
      isAutosaveCapable: false,
      mode: 'download-upload',
      tryRestore: vi.fn(async () => ({
        status: 'ready' as const,
        data: createEmptyAppData('Alex'),
        fileName: 'f.json',
        fromCache: true,
      })),
    });

    renderWithAdapter(adapter);

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('recovery-choice'));
  });

  it('runs tryRestore only once even under StrictMode double-invocation', async () => {
    const adapter = fakeAdapter();
    render(
      <AppProvider adapter={adapter}>
        <Probe />
      </AppProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));
    expect(adapter.tryRestore).toHaveBeenCalledTimes(1);
  });

  it('leaves bootstrapping inside StrictMode, whose effects mount twice', async () => {
    // Regression: the effect cleanup used to cancel the only in-flight restore,
    // so the app hung on "Loading…" forever in dev.
    const adapter = fakeAdapter();
    render(
      <StrictMode>
        <AppProvider adapter={adapter}>
          <Probe />
        </AppProvider>
      </StrictMode>,
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));
    expect(adapter.tryRestore).toHaveBeenCalledTimes(1);
  });

  it('reaches the ready state inside StrictMode when a file is restored', async () => {
    const adapter = fakeAdapter({
      tryRestore: vi.fn(async () => ({
        status: 'ready' as const,
        data: createEmptyAppData('Alex'),
        fileName: 'f.json',
        fromCache: false,
      })),
    });

    render(
      <StrictMode>
        <AppProvider adapter={adapter}>
          <Probe />
        </AppProvider>
      </StrictMode>,
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));
    expect(screen.getByTestId('profile')).toHaveTextContent('Alex');
  });
});

describe('startNewProfile', () => {
  it('creates the file and moves to the ready state', async () => {
    const adapter = fakeAdapter();
    renderWithAdapter(adapter);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));

    await userEvent.click(screen.getByRole('button', { name: 'create' }));

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));
    expect(adapter.createNew).toHaveBeenCalledWith('Alex');
  });

  it('stays on onboarding when the user cancels the file dialog', async () => {
    const { UserCancelledError } = await import('../storage/types');
    const adapter = fakeAdapter({
      createNew: vi.fn(async () => {
        throw new UserCancelledError();
      }),
    });

    renderWithAdapter(adapter);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));

    await userEvent.click(screen.getByRole('button', { name: 'create' }));

    await waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent('-'));
    expect(screen.getByTestId('status')).toHaveTextContent('onboarding');
  });

  it('surfaces a storage error message without crashing', async () => {
    const { StorageError } = await import('../storage/types');
    const adapter = fakeAdapter({
      createNew: vi.fn(async () => {
        throw new StorageError('Disk is full');
      }),
    });

    renderWithAdapter(adapter);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));

    await userEvent.click(screen.getByRole('button', { name: 'create' }));

    await waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent('Disk is full'));
  });
});

describe('autosave', () => {
  it('saves automatically and clears the dirty flag when the adapter supports it', async () => {
    const adapter = fakeAdapter({
      tryRestore: vi.fn(async () => ({
        status: 'ready' as const,
        data: createEmptyAppData('Alex'),
        fileName: 'f.json',
        fromCache: false,
      })),
    });

    renderWithAdapter(adapter);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));

    await userEvent.click(screen.getByRole('button', { name: 'add' }));

    await waitFor(() => expect(adapter.save).toHaveBeenCalledTimes(1), { timeout: 3000 });
    await waitFor(() => expect(screen.getByTestId('dirty')).toHaveTextContent('false'));
    expect(screen.getByTestId('save-status')).toHaveTextContent('saved');
  });

  it('never saves automatically when the adapter cannot autosave', async () => {
    const adapter = fakeAdapter({
      isAutosaveCapable: false,
      mode: 'download-upload',
      tryRestore: vi.fn(async () => ({
        status: 'ready' as const,
        data: createEmptyAppData('Alex'),
        fileName: 'f.json',
        fromCache: false,
      })),
    });

    renderWithAdapter(adapter);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));

    await userEvent.click(screen.getByRole('button', { name: 'add' }));

    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(adapter.save).not.toHaveBeenCalled();
    expect(screen.getByTestId('dirty')).toHaveTextContent('true');
  });

  it('reports a failed autosave without losing the dirty flag', async () => {
    const adapter = fakeAdapter({
      tryRestore: vi.fn(async () => ({
        status: 'ready' as const,
        data: createEmptyAppData('Alex'),
        fileName: 'f.json',
        fromCache: false,
      })),
      save: vi.fn(async () => {
        throw new Error('write failed');
      }),
    });

    renderWithAdapter(adapter);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));

    await userEvent.click(screen.getByRole('button', { name: 'add' }));

    await waitFor(() => expect(screen.getByTestId('save-status')).toHaveTextContent('error'), {
      timeout: 3000,
    });
    expect(screen.getByTestId('dirty')).toHaveTextContent('true');
  });
});

describe('useApp outside a provider', () => {
  it('throws a helpful error', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/AppProvider/);
    spy.mockRestore();
  });
});

describe('acceptUploadedFile', () => {
  it('loads a valid file chosen through an input element', async () => {
    function UploadProbe() {
      const { state, acceptUploadedFile } = useApp();
      return (
        <div>
          <span data-testid="status">{state.status}</span>
          <span data-testid="profile">{state.data?.profileName ?? '-'}</span>
          <input
            type="file"
            aria-label="file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void acceptUploadedFile(file);
            }}
          />
        </div>
      );
    }

    const adapter = fakeAdapter({ isAutosaveCapable: false, mode: 'download-upload' });
    render(
      <AppProvider adapter={adapter}>
        <UploadProbe />
      </AppProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));

    const file = new File([serializeAppData(createEmptyAppData('Uploaded'))], 'up.json', {
      type: 'application/json',
    });
    await userEvent.upload(screen.getByLabelText('file'), file);

    await waitFor(() => expect(screen.getByTestId('profile')).toHaveTextContent('Uploaded'));
  });
});
