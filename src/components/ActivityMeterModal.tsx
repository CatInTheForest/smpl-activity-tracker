import { useRef, useState, type FormEvent } from 'react';
import { todayIso } from '../domain/calendar';
import type { Entry } from '../domain/schema';
import { LIMITS } from '../domain/schema';
import { MAX_MINUTES_PER_DAY, fromMinutes, toMinutes } from '../domain/time';
import { Modal } from './Modal';
import { NoteToolbar } from './NoteToolbar';

export interface EntryFormValues {
  date: string;
  timeOfDay?: string;
  minutes: number;
  note?: string;
}

interface ActivityMeterModalProps {
  /** null puts the form in add mode. */
  entry: Entry | null;
  /** Preselected date when adding from a specific day cell. */
  defaultDate?: string;
  onSubmit: (values: EntryFormValues) => void;
  onClose: () => void;
}

export function ActivityMeterModal({
  entry,
  defaultDate,
  onSubmit,
  onClose,
}: ActivityMeterModalProps) {
  const isEdit = entry !== null;
  const initialDuration = fromMinutes(entry?.minutes ?? 0);
  const today = todayIso();

  const [date, setDate] = useState(entry?.date ?? defaultDate ?? today);
  const [timeOfDay, setTimeOfDay] = useState(entry?.timeOfDay ?? '');
  const [hours, setHours] = useState(String(initialDuration.hours));
  const [minutes, setMinutes] = useState(String(initialDuration.minutes));
  const [note, setNote] = useState(entry?.note ?? '');
  const [error, setError] = useState<string | null>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Pick a valid date.');
      return;
    }
    if (date > today) {
      setError('You cannot log time in the future.');
      return;
    }

    const spent = toMinutes(Number(hours), Number(minutes));
    if (spent <= 0) {
      setError('Enter how long the session lasted.');
      return;
    }
    if (spent > MAX_MINUTES_PER_DAY) {
      setError('A single session cannot exceed 24 hours.');
      return;
    }

    setError(null);
    const trimmedNote = note.trim();
    onSubmit({
      date,
      timeOfDay: timeOfDay === '' ? undefined : timeOfDay,
      minutes: spent,
      note: trimmedNote === '' ? undefined : trimmedNote,
    });
  }

  return (
    <Modal title="Log session" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="duration-inputs">
          <div className="field">
            <label htmlFor="entry-date">Date</label>
            <input
              id="entry-date"
              type="date"
              value={date}
              max={today}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="entry-time">Time of day</label>
            <input
              id="entry-time"
              type="time"
              value={timeOfDay}
              onChange={(event) => setTimeOfDay(event.target.value)}
            />
          </div>
        </div>

        <fieldset className="field">
          <legend>Time spent</legend>
          <div className="duration-inputs">
            <div>
              <label htmlFor="entry-hours">Hours</label>
              <input
                id="entry-hours"
                type="number"
                min={0}
                max={24}
                step={1}
                value={hours}
                onChange={(event) => setHours(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="entry-minutes">Minutes spent</label>
              <input
                id="entry-minutes"
                type="number"
                min={0}
                max={59}
                step={1}
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
              />
            </div>
          </div>
        </fieldset>

        <div className="field">
          <div className="note-field-header">
            <label htmlFor="entry-note">Notes</label>
            <NoteToolbar textareaRef={noteRef} value={note} onChange={setNote} />
          </div>
          <textarea
            ref={noteRef}
            id="entry-note"
            value={note}
            maxLength={LIMITS.entryNoteMax}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>

        {error ? <p className="field-error">{error}</p> : null}

        <div className="modal-actions">
          <button type="submit" className="primary">
            {isEdit ? 'Save session' : 'Add session'}
          </button>
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
