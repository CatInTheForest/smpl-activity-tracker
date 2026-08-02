import { useMemo, useState } from 'react';
import { completionPercent, entriesByDate } from '../domain/intensity';
import type { Activity } from '../domain/schema';
import { formatDuration } from '../domain/time';
import { ConfirmDialog } from './ConfirmDialog';
import { FormattedText } from './FormattedText';
import { Modal } from './Modal';
import './DayDetailsModal.css';

interface DayDetailsModalProps {
  activity: Activity;
  date: string;
  onAddEntry: (date: string) => void;
  onEditEntry: (entryId: string) => void;
  onDeleteEntry: (entryId: string) => void;
  onClose: () => void;
}

export function DayDetailsModal({
  activity,
  date,
  onAddEntry,
  onEditEntry,
  onDeleteEntry,
  onClose,
}: DayDetailsModalProps) {
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const dayEntries = useMemo(
    () => entriesByDate(activity.entries).get(date) ?? [],
    [activity.entries, date],
  );

  const totalMinutes = dayEntries.reduce((sum, entry) => sum + entry.minutes, 0);
  const percent = completionPercent(totalMinutes, activity.targetMinutesPerDay);

  if (pendingDeleteId) {
    return (
      <ConfirmDialog
        title="Delete session"
        message="This removes the logged time and its note for this session."
        confirmLabel="Delete"
        onConfirm={() => onDeleteEntry(pendingDeleteId)}
        onCancel={() => setPendingDeleteId(null)}
      />
    );
  }

  return (
    <Modal title={date} onClose={onClose}>
      <p className="day-summary">
        {totalMinutes > 0
          ? `${formatDuration(totalMinutes)} of ${formatDuration(activity.targetMinutesPerDay)} goal (${percent}%)`
          : 'Nothing logged on this day yet.'}
      </p>

      {dayEntries.length > 0 ? (
        <ul className="day-entries">
          {dayEntries.map((entry) => (
            <li key={entry.id} className="day-entry">
              <div className="day-entry-main">
                <span className="day-entry-time">{entry.timeOfDay ?? '--:--'}</span>
                <span className="day-entry-duration">{formatDuration(entry.minutes)}</span>
                <div className="day-entry-actions">
                  <button
                    type="button"
                    className="ghost"
                    aria-label={`Edit session at ${entry.timeOfDay ?? 'unknown time'}`}
                    onClick={() => onEditEntry(entry.id)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="ghost"
                    aria-label={`Delete session at ${entry.timeOfDay ?? 'unknown time'}`}
                    onClick={() => setPendingDeleteId(entry.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
              {entry.note ? <FormattedText text={entry.note} className="day-entry-note" /> : null}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="modal-actions">
        <button type="button" className="primary" onClick={() => onAddEntry(date)}>
          Add session
        </button>
        <button type="button" className="ghost" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
