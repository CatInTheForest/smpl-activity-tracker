import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyAppData, serializeAppData } from '../domain/schema';
import { createFileSystemAccessAdapter } from './fileSystemAccess';
import { StorageError, UserCancelledError } from './types';

const store = new Map<string, unknown>();

vi.mock('idb-keyval', () => ({
  get: vi.fn(async (key: string) => store.get(key)),
  set: vi.fn(async (key: string, value: unknown) => {
    store.set(key, value);
  }),
  del: vi.fn(async (key: string) => {
    store.delete(key);
  }),
}));

interface FakeHandleOptions {
  name?: string;
  contents?: string;
  permission?: PermissionState;
}

function fakeHandle({
  name = 'activity-tracker.json',
  contents = '',
  permission = 'granted',
}: FakeHandleOptions = {}) {
  const written: string[] = [];
  return {
    written,
    handle: {
      name,
      queryPermission: vi.fn(async () => permission),
      requestPermission: vi.fn(async () => permission),
      getFile: vi.fn(async () => ({ text: async () => contents })),
      createWritable: vi.fn(async () => ({
        write: vi.fn(async (value: string) => {
          written.push(value);
        }),
        close: vi.fn(async () => undefined),
      })),
    },
  };
}

beforeEach(() => {
  store.clear();
  Reflect.deleteProperty(window, 'showOpenFilePicker');
  Reflect.deleteProperty(window, 'showSaveFilePicker');
});

describe('tryRestore', () => {
  it('returns none when no handle was ever stored', async () => {
    await expect(createFileSystemAccessAdapter().tryRestore()).resolves.toEqual({ status: 'none' });
  });

  it('returns ready with parsed data when permission is granted', async () => {
    const { handle } = fakeHandle({ contents: serializeAppData(createEmptyAppData('Alex')) });
    store.set('dream-tracker/file-handle', handle);

    const result = await createFileSystemAccessAdapter().tryRestore();

    expect(result.status).toBe('ready');
    if (result.status === 'ready') {
      expect(result.data.profileName).toBe('Alex');
      expect(result.fromCache).toBe(false);
      expect(result.fileName).toBe('activity-tracker.json');
    }
  });

  it('returns needs-permission when the browser revoked access', async () => {
    const { handle } = fakeHandle({ permission: 'prompt' });
    store.set('dream-tracker/file-handle', handle);

    const result = await createFileSystemAccessAdapter().tryRestore();

    expect(result).toEqual({ status: 'needs-permission', fileName: 'activity-tracker.json' });
  });

  it('returns none and forgets the handle when the file is gone', async () => {
    const { handle } = fakeHandle();
    handle.getFile = vi.fn(async () => {
      throw new DOMException('not found', 'NotFoundError');
    });
    store.set('dream-tracker/file-handle', handle);

    await expect(createFileSystemAccessAdapter().tryRestore()).resolves.toEqual({ status: 'none' });
    expect(store.has('dream-tracker/file-handle')).toBe(false);
  });

  it('returns none when the stored file contains invalid data', async () => {
    const { handle } = fakeHandle({ contents: '{"nope":true}' });
    store.set('dream-tracker/file-handle', handle);

    await expect(createFileSystemAccessAdapter().tryRestore()).resolves.toEqual({ status: 'none' });
  });
});

describe('createNew', () => {
  it('writes an empty profile to the chosen file and remembers the handle', async () => {
    const { handle, written } = fakeHandle({ name: 'my-dreams.json' });
    Object.assign(window, { showSaveFilePicker: vi.fn(async () => handle) });

    const result = await createFileSystemAccessAdapter().createNew('Alex');

    expect(result.data.profileName).toBe('Alex');
    expect(result.fileName).toBe('my-dreams.json');
    expect(JSON.parse(written[0]!).profileName).toBe('Alex');
    expect(store.get('dream-tracker/file-handle')).toBe(handle);
  });

  it('surfaces cancellation as UserCancelledError', async () => {
    Object.assign(window, {
      showSaveFilePicker: vi.fn(async () => {
        throw new DOMException('aborted', 'AbortError');
      }),
    });

    await expect(createFileSystemAccessAdapter().createNew('Alex')).rejects.toBeInstanceOf(
      UserCancelledError,
    );
  });
});

describe('openExisting', () => {
  it('loads and validates the chosen file', async () => {
    const { handle } = fakeHandle({ contents: serializeAppData(createEmptyAppData('Bo')) });
    Object.assign(window, { showOpenFilePicker: vi.fn(async () => [handle]) });

    const result = await createFileSystemAccessAdapter().openExisting();

    expect(result.data.profileName).toBe('Bo');
    expect(store.get('dream-tracker/file-handle')).toBe(handle);
  });

  it('rejects an invalid file with a user-facing message and keeps no handle', async () => {
    const { handle } = fakeHandle({ contents: 'not json at all' });
    Object.assign(window, { showOpenFilePicker: vi.fn(async () => [handle]) });

    await expect(createFileSystemAccessAdapter().openExisting()).rejects.toBeInstanceOf(
      StorageError,
    );
    expect(store.has('dream-tracker/file-handle')).toBe(false);
  });
});

describe('save', () => {
  it('writes serialized data to the remembered handle', async () => {
    const { handle, written } = fakeHandle({
      contents: serializeAppData(createEmptyAppData('Alex')),
    });
    store.set('dream-tracker/file-handle', handle);

    const adapter = createFileSystemAccessAdapter();
    await adapter.tryRestore();
    await adapter.save(createEmptyAppData('Alex'));

    expect(JSON.parse(written.at(-1)!).profileName).toBe('Alex');
  });

  it('fails clearly when no file is open', async () => {
    await expect(
      createFileSystemAccessAdapter().save(createEmptyAppData('Alex')),
    ).rejects.toBeInstanceOf(StorageError);
  });
});

describe('adapter metadata', () => {
  it('reports autosave capability', () => {
    const adapter = createFileSystemAccessAdapter();
    expect(adapter.mode).toBe('fs-access');
    expect(adapter.isAutosaveCapable).toBe(true);
  });
});
