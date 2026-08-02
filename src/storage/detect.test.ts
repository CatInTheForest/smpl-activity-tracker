import { afterEach, describe, expect, it } from 'vitest';
import { createStorageAdapter, supportsFileSystemAccess } from './detect';

afterEach(() => {
  Reflect.deleteProperty(window, 'showOpenFilePicker');
  Reflect.deleteProperty(window, 'showSaveFilePicker');
});

describe('supportsFileSystemAccess', () => {
  it('is false when the pickers are absent', () => {
    expect(supportsFileSystemAccess()).toBe(false);
  });

  it('is true only when both pickers exist', () => {
    Object.assign(window, { showOpenFilePicker: () => undefined });
    expect(supportsFileSystemAccess()).toBe(false);

    Object.assign(window, { showSaveFilePicker: () => undefined });
    expect(supportsFileSystemAccess()).toBe(true);
  });
});

describe('createStorageAdapter', () => {
  it('picks the download/upload adapter without File System Access', () => {
    expect(createStorageAdapter().mode).toBe('download-upload');
  });

  it('picks the File System Access adapter when available', () => {
    Object.assign(window, {
      showOpenFilePicker: () => undefined,
      showSaveFilePicker: () => undefined,
    });
    expect(createStorageAdapter().mode).toBe('fs-access');
  });
});
