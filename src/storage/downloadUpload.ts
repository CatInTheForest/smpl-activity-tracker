import type { AppData } from '../domain/schema';
import { createEmptyAppData, parseAppData, serializeAppData } from '../domain/schema';
import type { RestoreResult, StorageAdapter } from './types';
import { StorageError } from './types';

const CACHE_KEY = 'dream-tracker/cache';
// Storage keys deliberately keep their original name so a file remembered
// under the old branding still opens.
const DEFAULT_FILE_NAME = 'activity-tracker.json';

interface CachePayload {
  fileName: string;
  data: unknown;
}

/** Validate a user-picked File. Exported so the file input can reuse it. */
export async function readFileAsAppData(file: File): Promise<AppData> {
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

function writeCache(fileName: string, data: AppData): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ fileName, data } satisfies CachePayload));
  } catch {
    // Quota exceeded or storage disabled. The in-memory copy is still valid,
    // and the user can always save manually, so this is not fatal.
  }
}

function clearCache(): void {
  localStorage.removeItem(CACHE_KEY);
}

function triggerDownload(fileName: string, data: AppData): void {
  const blob = new Blob([serializeAppData(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function createDownloadUploadAdapter(): StorageAdapter {
  let fileName = DEFAULT_FILE_NAME;

  return {
    mode: 'download-upload',
    isAutosaveCapable: false,

    async tryRestore(): Promise<RestoreResult> {
      const cached = localStorage.getItem(CACHE_KEY);
      if (!cached) return { status: 'none' };

      let payload: CachePayload;
      try {
        payload = JSON.parse(cached) as CachePayload;
      } catch {
        clearCache();
        return { status: 'none' };
      }

      const parsed = parseAppData(payload.data);
      if (!parsed.ok) {
        clearCache();
        return { status: 'none' };
      }

      fileName = payload.fileName || DEFAULT_FILE_NAME;
      return { status: 'ready', data: parsed.data, fileName, fromCache: true };
    },

    async grantPermission(): Promise<AppData> {
      throw new StorageError(
        'This browser cannot reopen a file automatically. Choose the file again.',
      );
    },

    async createNew(profileName: string) {
      const data = createEmptyAppData(profileName);
      fileName = DEFAULT_FILE_NAME;
      writeCache(fileName, data);
      return { data, fileName };
    },

    async openExisting(): Promise<{ data: AppData; fileName: string }> {
      throw new StorageError('Use the file input to choose a file in this browser.');
    },

    async save(data: AppData): Promise<void> {
      writeCache(fileName, data);
      triggerDownload(fileName, data);
    },
  };
}
