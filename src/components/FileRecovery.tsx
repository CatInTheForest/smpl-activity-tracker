import { useApp } from '../state/AppContext';
import { Onboarding } from './Onboarding';
import './Screens.css';

export function FileRecovery() {
  const { state, dispatch, grantPermission, continueFromCache, acceptUploadedFile } = useApp();

  // The user chose to start over; onboarding owns that flow.
  if (state.status === 'onboarding') return <Onboarding />;

  const isPermissionMode = state.status === 'needs-permission';

  return (
    <main className="screen screen-centered">
      <div className="card screen-card">
        <h1 className="screen-title">Welcome back</h1>
        <p className="screen-subtitle">
          {isPermissionMode
            ? `This browser needs your permission again to read ${state.fileName ?? 'your file'}.`
            : `A local copy of ${state.fileName ?? 'your file'} is available in this browser.`}
        </p>

        {state.errorMessage ? <p className="field-error">{state.errorMessage}</p> : null}

        <div className="onboarding-actions">
          {isPermissionMode ? (
            <button type="button" className="primary" onClick={() => void grantPermission()}>
              Allow access
            </button>
          ) : (
            <button type="button" className="primary" onClick={continueFromCache}>
              Continue with saved copy
            </button>
          )}

          {isPermissionMode ? (
            <button
              type="button"
              className="ghost"
              onClick={() => dispatch({ type: 'SHOW_ONBOARDING' })}
            >
              Choose a different file
            </button>
          ) : (
            <div className="field">
              <label htmlFor="reopen-file">Open the file again</label>
              <input
                id="reopen-file"
                type="file"
                accept="application/json,.json"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void acceptUploadedFile(file);
                }}
              />
            </div>
          )}
        </div>

        <p className="screen-note">
          Reopen the file if it was changed somewhere else since your last visit.
        </p>
      </div>
    </main>
  );
}
