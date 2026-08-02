import { del, get, set } from 'idb-keyval';
import type { AppData } from '../domain/schema';
import { createEmptyAppData, parseAppData, serializeAppData } from '../domain/schema';
import type { RestoreResult, StorageAdapter } from './types';
import { StorageError, UserCancelledError } from './types';

const HANDLE_KEY = 'dream-tracker/file-handle';
// Storage keys deliberately keep their original name so a file remembered
// under the old branding still opens.
const DEFAULT_FILE_NAME = 'activity-tracker.json';

/** Minimal structural types for the File System Access API. */
interface FileHandleLike {
  name: string;
  queryPermission(descriptor: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(descriptor: { mode: 'readwrite' }): Promise<PermissionState>;
  getFile(): Promise<{ text(): Promise<string> }>;
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>;
}

interface FilePickerWindow {
  showOpenFilePicker?: (options: unknown) => Promise<FileHandleLike[]>;
  showSaveFilePicker?: (options: unknown) => Promise<FileHandleLike>;
}

const PICKER_OPTIONS = {
  suggestedName: DEFAULT_FILE_NAME,
  types: [
    {
      description: 'Activity Tracker data',
      accept: { 'application/json': ['.json'] },
    },
  ],
} as const;

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

async function readAndValidate(handle: FileHandleLike): Promise<AppData> {
  const file = await handle.getFile();
  const text = await file.text();

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new StorageError('This file is not valid JSON.');
  }

  const parsed = parseAppData(raw);
  if (!parsed.ok) throw new StorageError(parsed.error);
  return parsed.data;
}

async function writeFile(handle: FileHandleLike, data: AppData): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(serializeAppData(data));
  await writable.close();
}

export function createFileSystemAccessAdapter(): StorageAdapter {
  let currentHandle: FileHandleLike | null = null;

  async function remember(handle: FileHandleLike): Promise<void> {
    currentHandle = handle;
    await set(HANDLE_KEY, handle);
  }

  async function forget(): Promise<void> {
    currentHandle = null;
    await del(HANDLE_KEY);
  }

  return {
    mode: 'fs-access',
    isAutosaveCapable: true,

    async tryRestore(): Promise<RestoreResult> {
      const handle = (await get(HANDLE_KEY)) as FileHandleLike | undefined;
      if (!handle) return { status: 'none' };

      try {
        const permission = await handle.queryPermission({ mode: 'readwrite' });
        if (permission !== 'granted') {
          currentHandle = handle;
          return { status: 'needs-permission', fileName: handle.name };
        }

        const data = await readAndValidate(handle);
        currentHandle = handle;
        return { status: 'ready', data, fileName: handle.name, fromCache: false };
      } catch {
        // File moved, deleted, or corrupted: drop the stale handle and start over.
        await forget();
        return { status: 'none' };
      }
    },

    async grantPermission(): Promise<AppData> {
      const handle = currentHandle ?? ((await get(HANDLE_KEY)) as FileHandleLike | undefined);
      if (!handle) throw new StorageError('No remembered file to reopen.');

      const permission = await handle.requestPermission({ mode: 'readwrite' });
      if (permission !== 'granted') {
        throw new StorageError('Access to the file was not granted.');
      }

      const data = await readAndValidate(handle);
      await remember(handle);
      return data;
    },

    async createNew(profileName: string) {
      const picker = (window as FilePickerWindow).showSaveFilePicker;
      if (!picker) throw new StorageError('This browser cannot create files directly.');

      let handle: FileHandleLike;
      try {
        handle = await picker(PICKER_OPTIONS);
      } catch (error) {
        if (isAbort(error)) throw new UserCancelledError();
        throw error;
      }

      const data = createEmptyAppData(profileName);
      await writeFile(handle, data);
      await remember(handle);
      return { data, fileName: handle.name };
    },

    async openExisting() {
      const picker = (window as FilePickerWindow).showOpenFilePicker;
      if (!picker) throw new StorageError('This browser cannot open files directly.');

      let handle: FileHandleLike;
      try {
        const [picked] = await picker({ ...PICKER_OPTIONS, multiple: false });
        if (!picked) throw new UserCancelledError();
        handle = picked;
      } catch (error) {
        if (isAbort(error)) throw new UserCancelledError();
        throw error;
      }

      const data = await readAndValidate(handle);
      await remember(handle);
      return { data, fileName: handle.name };
    },

    async save(data: AppData): Promise<void> {
      if (!currentHandle) {
        throw new StorageError('No file is open, so there is nothing to save to.');
      }
      await writeFile(currentHandle, data);
    },
  };
}
