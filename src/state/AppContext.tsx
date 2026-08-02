import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
} from 'react';
import type { AppData } from '../domain/schema';
import { createStorageAdapter } from '../storage/detect';
import { readFileAsAppData } from '../storage/downloadUpload';
import type { StorageAdapter } from '../storage/types';
import { StorageError, UserCancelledError } from '../storage/types';
import { appReducer, initialState } from './appReducer';
import type { AppAction, AppState } from './appReducer';

const AUTOSAVE_DELAY_MS = 1000;

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface AppContextValue {
  state: AppState;
  dispatch: Dispatch<AppAction>;
  adapter: StorageAdapter;
  saveStatus: SaveStatus;
  saveNow: () => Promise<void>;
  startNewProfile: (profileName: string) => Promise<void>;
  openExistingFile: () => Promise<void>;
  acceptUploadedFile: (file: File) => Promise<void>;
  grantPermission: () => Promise<void>;
  continueFromCache: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside an AppProvider');
  return value;
}

interface AppProviderProps {
  children: ReactNode;
  /** Injected in tests; defaults to the browser-appropriate adapter. */
  adapter?: StorageAdapter;
}

export function AppProvider({ children, adapter: injectedAdapter }: AppProviderProps) {
  const adapter = useMemo(() => injectedAdapter ?? createStorageAdapter(), [injectedAdapter]);
  const [state, dispatch] = useReducer(appReducer, initialState);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');

  const bootstrapped = useRef(false);
  // Latest data, so the debounced save always writes the newest snapshot.
  const latestData = useRef<AppData | null>(null);
  latestData.current = state.data;
  // Mirrors status so the async bootstrap can tell whether the user already
  // moved on (e.g. picked a file) before tryRestore resolved.
  const latestStatus = useRef(state.status);
  latestStatus.current = state.status;

  /**
   * Turn any thrown value into a dispatch. Dismissing a file dialog is silent;
   * everything else names the underlying error, because a button that appears
   * to do nothing is indistinguishable from a broken app.
   */
  const handleFailure = useCallback((error: unknown) => {
    if (error instanceof UserCancelledError) return;

    if (error instanceof StorageError) {
      dispatch({ type: 'SET_ERROR', message: error.message });
      return;
    }

    const detail =
      error instanceof Error ? `${error.name}: ${error.message}` : String(error);
    dispatch({
      type: 'SET_ERROR',
      message: `Could not access the file (${detail}). Try again, and make sure no other file dialog is already open.`,
    });
  }, []);

  useEffect(() => {
    // The ref alone guarantees a single restore. Deliberately no cleanup-based
    // cancellation: StrictMode mounts, unmounts, then remounts, and cancelling
    // on that fake unmount would discard the only in-flight restore and strand
    // the app on the loading screen.
    if (bootstrapped.current) return;
    bootstrapped.current = true;

    void (async () => {
      const result = await adapter.tryRestore();

      // The user may have opened a file while tryRestore was still running.
      // Their choice wins; never clobber it with the restore outcome.
      if (latestStatus.current !== 'bootstrapping') return;

      switch (result.status) {
        case 'ready':
          dispatch(
            result.fromCache
              ? { type: 'RECOVERY_CHOICE', data: result.data, fileName: result.fileName }
              : { type: 'DATA_LOADED', data: result.data, fileName: result.fileName },
          );
          break;
        case 'needs-permission':
          dispatch({ type: 'NEEDS_PERMISSION', fileName: result.fileName });
          break;
        default:
          dispatch({ type: 'SHOW_ONBOARDING' });
      }
    })();
  }, [adapter]);

  const saveNow = useCallback(async () => {
    const data = latestData.current;
    if (!data) return;

    setSaveStatus('saving');
    try {
      await adapter.save(data);
      dispatch({ type: 'MARK_SAVED' });
      setSaveStatus('saved');
    } catch {
      // Keep the dirty flag so the user can retry or save manually.
      setSaveStatus('error');
    }
  }, [adapter]);

  useEffect(() => {
    if (!adapter.isAutosaveCapable || !state.dirty || state.status !== 'ready') return;

    const timer = setTimeout(() => void saveNow(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [adapter.isAutosaveCapable, saveNow, state.dirty, state.status]);

  useEffect(() => {
    if (adapter.isAutosaveCapable || !state.dirty) return;

    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }

    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [adapter.isAutosaveCapable, state.dirty]);

  const startNewProfile = useCallback(
    async (profileName: string) => {
      try {
        const { data, fileName } = await adapter.createNew(profileName);
        dispatch({ type: 'DATA_LOADED', data, fileName });
      } catch (error) {
        handleFailure(error);
      }
    },
    [adapter, handleFailure],
  );

  const openExistingFile = useCallback(async () => {
    try {
      const { data, fileName } = await adapter.openExisting();
      dispatch({ type: 'DATA_LOADED', data, fileName });
    } catch (error) {
      handleFailure(error);
    }
  }, [adapter, handleFailure]);

  const acceptUploadedFile = useCallback(
    async (file: File) => {
      try {
        const data = await readFileAsAppData(file);
        dispatch({ type: 'DATA_LOADED', data, fileName: file.name });
      } catch (error) {
        handleFailure(error);
      }
    },
    [handleFailure],
  );

  const grantPermission = useCallback(async () => {
    try {
      const data = await adapter.grantPermission();
      dispatch({ type: 'DATA_LOADED', data, fileName: state.fileName ?? 'activity-tracker.json' });
    } catch (error) {
      handleFailure(error);
    }
  }, [adapter, handleFailure, state.fileName]);

  const continueFromCache = useCallback(() => {
    if (!state.data) return;
    dispatch({
      type: 'DATA_LOADED',
      data: state.data,
      fileName: state.fileName ?? 'activity-tracker.json',
    });
  }, [state.data, state.fileName]);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      dispatch,
      adapter,
      saveStatus,
      saveNow,
      startNewProfile,
      openExistingFile,
      acceptUploadedFile,
      grantPermission,
      continueFromCache,
    }),
    [
      acceptUploadedFile,
      adapter,
      continueFromCache,
      grantPermission,
      openExistingFile,
      saveNow,
      saveStatus,
      startNewProfile,
      state,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
