import { createDownloadUploadAdapter } from './downloadUpload';
import { createFileSystemAccessAdapter } from './fileSystemAccess';
import type { StorageAdapter } from './types';

/** Feature detection, never user-agent sniffing. */
export function supportsFileSystemAccess(): boolean {
  return 'showOpenFilePicker' in window && 'showSaveFilePicker' in window;
}

export function createStorageAdapter(): StorageAdapter {
  return supportsFileSystemAccess()
    ? createFileSystemAccessAdapter()
    : createDownloadUploadAdapter();
}
