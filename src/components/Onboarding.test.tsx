import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyAppData, serializeAppData } from '../domain/schema';
import { AppProvider } from '../state/AppContext';
import type { StorageAdapter } from '../storage/types';
import { Onboarding } from './Onboarding';

function fakeAdapter(overrides: Partial<StorageAdapter> = {}): StorageAdapter {
  return {
    mode: 'fs-access',
    isAutosaveCapable: true,
    tryRestore: vi.fn(async () => ({ status: 'none' as const })),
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

function renderOnboarding(adapter = fakeAdapter()) {
  render(
    <AppProvider adapter={adapter}>
      <Onboarding />
    </AppProvider>,
  );
  return adapter;
}

afterEach(() => {
  Reflect.deleteProperty(window, 'showOpenFilePicker');
  Reflect.deleteProperty(window, 'showSaveFilePicker');
});

describe('Onboarding', () => {
  it('offers both starting paths', () => {
    renderOnboarding();
    expect(screen.getByRole('button', { name: /create new/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /open existing/i })).toBeInTheDocument();
  });

  it('asks for a name before creating a file', async () => {
    const adapter = renderOnboarding();

    await userEvent.click(screen.getByRole('button', { name: /create new/i }));
    await userEvent.click(screen.getByRole('button', { name: /^continue$/i }));

    expect(await screen.findByText(/enter your name/i)).toBeInTheDocument();
    expect(adapter.createNew).not.toHaveBeenCalled();
  });

  it('creates a profile with the entered name', async () => {
    const adapter = renderOnboarding();

    await userEvent.click(screen.getByRole('button', { name: /create new/i }));
    await userEvent.type(screen.getByLabelText(/your name/i), 'Alex');
    await userEvent.click(screen.getByRole('button', { name: /^continue$/i }));

    await waitFor(() => expect(adapter.createNew).toHaveBeenCalledWith('Alex'));
  });

  it('uses the native picker to open a file when the browser supports it', async () => {
    Object.assign(window, {
      showOpenFilePicker: () => undefined,
      showSaveFilePicker: () => undefined,
    });
    const adapter = renderOnboarding();

    await userEvent.click(screen.getByRole('button', { name: /open existing/i }));

    await waitFor(() => expect(adapter.openExisting).toHaveBeenCalledTimes(1));
  });

  it('falls back to a file input when the browser has no picker', async () => {
    const adapter = renderOnboarding(
      fakeAdapter({ mode: 'download-upload', isAutosaveCapable: false }),
    );

    const file = new File([serializeAppData(createEmptyAppData('Uploaded'))], 'up.json', {
      type: 'application/json',
    });
    await userEvent.upload(screen.getByLabelText(/choose a file/i), file);

    await waitFor(() => expect(adapter.openExisting).not.toHaveBeenCalled());
    // Specific enough not to also match the "Nothing is uploaded anywhere" blurb.
    expect(await screen.findByText(/loaded profile: uploaded/i)).toBeInTheDocument();
  });

  it('warns that this browser cannot autosave', () => {
    renderOnboarding(fakeAdapter({ mode: 'download-upload', isAutosaveCapable: false }));
    expect(screen.getByText(/save your file manually/i)).toBeInTheDocument();
  });
});
