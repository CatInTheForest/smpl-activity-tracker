import type { AppData } from '../domain/schema';

export type StorageMode = 'fs-access' | 'download-upload';

export type RestoreResult =
  /** Nothing to restore — show onboarding. */
  | { status: 'none' }
  /** A file is remembered but the browser revoked read access. */
  | { status: 'needs-permission'; fileName: string }
  /** Data is loaded. `fromCache` means it came from a local buffer, not the file itself. */
  | { status: 'ready'; data: AppData; fileName: string; fromCache: boolean };

export interface StorageAdapter {
  readonly mode: StorageMode;
  /** True when save() writes straight to disk with no user interaction. */
  readonly isAutosaveCapable: boolean;
  /** Called once on startup to decide which screen to show. Never throws. */
  tryRestore(): Promise<RestoreResult>;
  /** Re-request access to the remembered file. Only meaningful for 'fs-access'. */
  grantPermission(): Promise<AppData>;
  createNew(profileName: string): Promise<{ data: AppData; fileName: string }>;
  openExisting(): Promise<{ data: AppData; fileName: string }>;
  save(data: AppData): Promise<void>;
}

/** Error carrying a message that is safe to show the user verbatim. */
export class StorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageError';
  }
}

/** Thrown when the user dismisses a native file dialog. Callers treat it as a no-op. */
export class UserCancelledError extends Error {
  constructor() {
    super('Cancelled by user');
    this.name = 'UserCancelledError';
  }
}
