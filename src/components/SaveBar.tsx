import { useApp } from '../state/AppContext';

export function SaveBar() {
  const { state, adapter, saveStatus, saveNow } = useApp();

  function statusText(): string {
    if (saveStatus === 'error') return 'Your file could not be saved. Try again.';
    if (saveStatus === 'saving') return 'Saving…';
    if (state.dirty) return 'Unsaved changes';
    if (adapter.isAutosaveCapable) return 'Changes are saved automatically';
    return 'Saved';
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
      {adapter.isAutosaveCapable ? null : (
        <button
          type="button"
          className="accent"
          disabled={!state.dirty}
          onClick={() => void saveNow()}
        >
          Save file
        </button>
      )}
    </div>
  );
}
