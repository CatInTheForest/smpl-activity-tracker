import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyAppData } from '../domain/schema';
import { AppProvider } from '../state/AppContext';
import type { RestoreResult, StorageAdapter } from '../storage/types';
import { FileRecovery } from './FileRecovery';

function fakeAdapter(
  restore: RestoreResult,
  overrides: Partial<StorageAdapter> = {},
): StorageAdapter {
  return {
    mode: 'fs-access',
    isAutosaveCapable: true,
    tryRestore: vi.fn(async () => restore),
    grantPermission: vi.fn(async () => createEmptyAppData('Alex')),
    createNew: vi.fn(async () => ({ data: createEmptyAppData('Alex'), fileName: 'f.json' })),
    openExisting: vi.fn(async () => ({ data: createEmptyAppData('Bo'), fileName: 'bo.json' })),
    save: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe('FileRecovery in permission mode', () => {
  it('names the file and offers to restore access', async () => {
    const adapter = fakeAdapter({ status: 'needs-permission', fileName: 'my-dreams.json' });
    render(
      <AppProvider adapter={adapter}>
        <FileRecovery />
      </AppProvider>,
    );

    expect(await screen.findByText(/my-dreams\.json/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /allow access/i }));

    await waitFor(() => expect(adapter.grantPermission).toHaveBeenCalledTimes(1));
  });

  it('lets the user start over instead', async () => {
    const adapter = fakeAdapter({ status: 'needs-permission', fileName: 'my-dreams.json' });
    render(
      <AppProvider adapter={adapter}>
        <FileRecovery />
      </AppProvider>,
    );

    await screen.findByText(/my-dreams\.json/);
    await userEvent.click(screen.getByRole('button', { name: /choose a different file/i }));

    expect(await screen.findByRole('heading', { name: /activity tracker/i })).toBeInTheDocument();
  });
});

describe('FileRecovery in cached-copy mode', () => {
  const cached: RestoreResult = {
    status: 'ready',
    data: createEmptyAppData('Alex'),
    fileName: 'my-dreams.json',
    fromCache: true,
  };

  it('offers to continue from the saved copy', async () => {
    const adapter = fakeAdapter(cached, { mode: 'download-upload', isAutosaveCapable: false });
    render(
      <AppProvider adapter={adapter}>
        <FileRecovery />
      </AppProvider>,
    );

    expect(
      await screen.findByRole('button', { name: /continue with saved copy/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/open the file again/i)).toBeInTheDocument();
  });
});
