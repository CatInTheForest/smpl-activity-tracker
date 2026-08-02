import { useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { ConfirmDialog } from './ConfirmDialog';
import { ThemeToggle } from './ThemeToggle';

export function SaveBar() {
  const { state, adapter, saveStatus, saveNow, openExistingFile, acceptUploadedFile } = useApp();
  const fileInput = useRef<HTMLInputElement>(null);
  const [confirmingSwitch, setConfirmingSwitch] = useState(false);

  const canUseNativePicker = adapter.mode === 'fs-access';

  function statusText(): string {
    if (saveStatus === 'error') return 'Your file could not be saved. Try again.';
    if (saveStatus === 'saving') return 'Saving…';
    if (state.dirty) return 'Unsaved changes';
    if (adapter.isAutosaveCapable) return 'Changes are saved automatically';
    return 'Saved';
  }

  function beginSwitch() {
    // Without autosave, switching would discard whatever is not downloaded yet.
    if (state.dirty && !adapter.isAutosaveCapable) {
      setConfirmingSwitch(true);
      return;
    }
    openFilePicker();
  }

  function openFilePicker() {
    setConfirmingSwitch(false);
    if (canUseNativePicker) void openExistingFile();
    else fileInput.current?.click();
  }

  return (
    <div className="save-bar">
      <span className="save-file" title={state.fileName ?? undefined}>
        {state.fileName ?? 'No file'}
      </span>
      <span
        className={[
          'save-status',
          saveStatus === 'error' ? 'save-status-error' : '',
          state.dirty && saveStatus !== 'error' ? 'save-status-dirty' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {statusText()}
      </span>

      <div className="save-bar-controls">
        <ThemeToggle />

        <button type="button" onClick={beginSwitch}>
          Open another file
        </button>

        {adapter.isAutosaveCapable ? null : (
          <button
            type="button"
            className="primary rec"
            disabled={!state.dirty}
            onClick={() => void saveNow()}
          >
            Save file
          </button>
        )}
      </div>

      {/* Firefox and Safari have no picker, so the switch runs through an input. */}
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        className="visually-hidden"
        aria-label="Choose a file to open"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void acceptUploadedFile(file);
          event.target.value = '';
        }}
      />

      {state.errorMessage ? <p className="field-error save-bar-error">{state.errorMessage}</p> : null}

      {confirmingSwitch ? (
        <ConfirmDialog
          title="Open another file"
          message="This file has changes you have not saved yet. Opening another file discards them."
          confirmLabel="Discard and open"
          onConfirm={openFilePicker}
          onCancel={() => setConfirmingSwitch(false)}
        />
      ) : null}
    </div>
  );
}
