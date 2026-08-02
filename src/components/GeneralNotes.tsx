import { LIMITS } from '../domain/schema';

interface GeneralNotesProps {
  notes: string;
  onChange: (notes: string) => void;
}

export function GeneralNotes({ notes, onChange }: GeneralNotesProps) {
  return (
    <section className="card notes-card">
      <label htmlFor="general-notes" className="notes-label">
        General notes for the activity
      </label>
      <textarea
        id="general-notes"
        className="notes-textarea"
        value={notes}
        maxLength={LIMITS.generalNotesMax}
        placeholder="1. To buy a book&#10;2. Start to read first chapter"
        onChange={(event) => onChange(event.target.value)}
      />
    </section>
  );
}
