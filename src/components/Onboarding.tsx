import { useState, type FormEvent } from 'react';
import { LIMITS } from '../domain/schema';
import { useApp } from '../state/AppContext';
import './Screens.css';

export function Onboarding() {
  const { state, adapter, startNewProfile, openExistingFile, acceptUploadedFile } = useApp();
  const [mode, setMode] = useState<'choose' | 'name'>('choose');
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);

  const canUseNativePicker = adapter.mode === 'fs-access';

  function handleSubmitName(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();

    if (trimmed.length === 0) {
      setNameError('Please enter your name.');
      return;
    }

    setNameError(null);
    void startNewProfile(trimmed);
  }

  return (
    <main className="screen screen-centered">
      <div className="card screen-card">
        <h1 className="screen-title">Activity Tracker</h1>
        <p className="screen-subtitle">
          Your data lives in a single JSON file on your own computer. Nothing is uploaded anywhere.
        </p>

        {state.errorMessage ? <p className="field-error">{state.errorMessage}</p> : null}
        {state.data ? (
          <p className="screen-subtitle">Loaded profile: {state.data.profileName}</p>
        ) : null}

        {mode === 'choose' ? (
          <div className="onboarding-actions">
            <button type="button" className="primary" onClick={() => setMode('name')}>
              Create new file
            </button>

            {canUseNativePicker ? (
              <button type="button" className="ghost" onClick={() => void openExistingFile()}>
                Open existing file
              </button>
            ) : (
              <div className="field">
                <label htmlFor="existing-file">Open existing file — choose a file</label>
                <input
                  id="existing-file"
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
        ) : (
          <form onSubmit={handleSubmitName}>
            <div className="field">
              <label htmlFor="profile-name">Your name</label>
              <input
                id="profile-name"
                value={name}
                maxLength={LIMITS.profileNameMax}
                autoComplete="off"
                onChange={(event) => setName(event.target.value)}
              />
              {nameError ? <p className="field-error">{nameError}</p> : null}
            </div>

            <div className="modal-actions">
              <button type="submit" className="primary">
                Continue
              </button>
              <button type="button" className="ghost" onClick={() => setMode('choose')}>
                Back
              </button>
            </div>
          </form>
        )}

        {!adapter.isAutosaveCapable ? (
          <p className="screen-note">
            This browser cannot write to files directly, so you will save your file manually with
            the Save button. Your work is kept in this browser between visits.
          </p>
        ) : null}
      </div>
    </main>
  );
}
