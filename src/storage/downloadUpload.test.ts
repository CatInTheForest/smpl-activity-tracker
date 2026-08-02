import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyAppData, serializeAppData } from '../domain/schema';
import { createDownloadUploadAdapter, readFileAsAppData } from './downloadUpload';
import { StorageError } from './types';

const CACHE_KEY = 'dream-tracker/cache';

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('tryRestore', () => {
  it('returns none when the cache is empty', async () => {
    await expect(createDownloadUploadAdapter().tryRestore()).resolves.toEqual({ status: 'none' });
  });

  it('returns cached data marked fromCache', async () => {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ fileName: 'my.json', data: createEmptyAppData('Alex') }),
    );

    const result = await createDownloadUploadAdapter().tryRestore();

    expect(result.status).toBe('ready');
    if (result.status === 'ready') {
      expect(result.data.profileName).toBe('Alex');
      expect(result.fileName).toBe('my.json');
      expect(result.fromCache).toBe(true);
    }
  });

  it('discards a corrupted cache instead of failing', async () => {
    localStorage.setItem(CACHE_KEY, '{{{ broken');
    await expect(createDownloadUploadAdapter().tryRestore()).resolves.toEqual({ status: 'none' });
    expect(localStorage.getItem(CACHE_KEY)).toBeNull();
  });

  it('discards a cache whose data no longer validates', async () => {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ fileName: 'x.json', data: { nope: 1 } }));
    await expect(createDownloadUploadAdapter().tryRestore()).resolves.toEqual({ status: 'none' });
  });
});

describe('createNew', () => {
  it('creates an empty profile and caches it without touching the disk', async () => {
    const result = await createDownloadUploadAdapter().createNew('Alex');

    expect(result.data.profileName).toBe('Alex');
    expect(result.fileName).toBe('activity-tracker.json');
    expect(JSON.parse(localStorage.getItem(CACHE_KEY)!).data.profileName).toBe('Alex');
  });
});

describe('save', () => {
  it('updates the cache and triggers a download', async () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:fake'),
      revokeObjectURL: vi.fn(),
    });

    const adapter = createDownloadUploadAdapter();
    await adapter.createNew('Alex');
    await adapter.save(createEmptyAppData('Bo'));

    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem(CACHE_KEY)!).data.profileName).toBe('Bo');
  });
});

describe('grantPermission', () => {
  it('is not applicable and fails clearly', async () => {
    await expect(createDownloadUploadAdapter().grantPermission()).rejects.toBeInstanceOf(
      StorageError,
    );
  });
});

describe('readFileAsAppData', () => {
  it('parses a valid file', async () => {
    const file = new File([serializeAppData(createEmptyAppData('Alex'))], 'a.json', {
      type: 'application/json',
    });
    await expect(readFileAsAppData(file)).resolves.toMatchObject({ profileName: 'Alex' });
  });

  it('rejects invalid JSON with a user-facing message', async () => {
    const file = new File(['nope'], 'a.json', { type: 'application/json' });
    await expect(readFileAsAppData(file)).rejects.toBeInstanceOf(StorageError);
  });

  it('rejects JSON that is not a Activity Tracker file', async () => {
    const file = new File(['{"a":1}'], 'a.json', { type: 'application/json' });
    await expect(readFileAsAppData(file)).rejects.toBeInstanceOf(StorageError);
  });
});

describe('adapter metadata', () => {
  it('reports that autosave is unavailable', () => {
    const adapter = createDownloadUploadAdapter();
    expect(adapter.mode).toBe('download-upload');
    expect(adapter.isAutosaveCapable).toBe(false);
  });
});
