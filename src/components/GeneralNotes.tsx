import { useEffect, useRef, useState } from 'react';
import { LIMITS } from '../domain/schema';
import { FormattedText } from './FormattedText';
import { NoteToolbar } from './NoteToolbar';

interface GeneralNotesProps {
  notes: string;
  onChange: (notes: string) => void;
}

const PLACEHOLDER = '1. Buy a book\n2. Start to read first chapter';

export function GeneralNotes({ notes, onChange }: GeneralNotesProps) {
  const [editing, setEditing] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (editing) textarea.current?.focus();
  }, [editing]);

  return (
    <section className="card notes-card">
      <header className="notes-header">
        <h2 id="general-notes-label" className="label notes-label">
          General notes for the activity
        </h2>

        <div className="notes-controls">
          {editing ? <NoteToolbar textareaRef={textarea} value={notes} onChange={onChange} /> : null}
          <button type="button" onClick={() => setEditing((current) => !current)}>
            {editing ? 'Done' : 'Edit notes'}
          </button>
        </div>
      </header>

      {editing ? (
        <textarea
          ref={textarea}
          className="notes-textarea"
          aria-labelledby="general-notes-label"
          value={notes}
          maxLength={LIMITS.generalNotesMax}
          placeholder={PLACEHOLDER}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : (
        <FormattedText
          text={notes}
          className={`notes-view${notes.trim() === '' ? ' notes-view-empty' : ''}`}
        />
      )}
    </section>
  );
}
