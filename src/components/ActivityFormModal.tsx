import { useState, type FormEvent } from 'react';
import { PALETTE, randomPaletteColor } from '../domain/palette';
import type { Activity } from '../domain/schema';
import { LIMITS } from '../domain/schema';
import { MAX_MINUTES_PER_DAY, fromMinutes, toMinutes } from '../domain/time';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';
import './ActivityFormModal.css';

export interface ActivityFormValues {
  title: string;
  targetMinutesPerDay: number;
  color: string;
}

interface ActivityFormModalProps {
  /** null puts the form in add mode. */
  activity: Activity | null;
  onSubmit: (values: ActivityFormValues) => void;
  onDelete: () => void;
  onClose: () => void;
}

type ColorMode = 'choose' | 'random';

export function ActivityFormModal({
  activity,
  onSubmit,
  onDelete,
  onClose,
}: ActivityFormModalProps) {
  const isEdit = activity !== null;
  const initialTarget = fromMinutes(activity?.targetMinutesPerDay ?? 60);

  const [title, setTitle] = useState(activity?.title ?? '');
  const [hours, setHours] = useState(String(initialTarget.hours));
  const [minutes, setMinutes] = useState(String(initialTarget.minutes));
  const [colorMode, setColorMode] = useState<ColorMode>('choose');
  const [color, setColor] = useState<string>(activity?.color ?? PALETTE[0]);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0) {
      setError('Title is required.');
      return;
    }

    const target = toMinutes(Number(hours), Number(minutes));
    if (target <= 0) {
      setError('Set a daily goal greater than zero.');
      return;
    }
    if (target > MAX_MINUTES_PER_DAY) {
      setError('A daily goal cannot exceed 24 hours.');
      return;
    }

    setError(null);
    onSubmit({
      title: trimmedTitle,
      targetMinutesPerDay: target,
      color: colorMode === 'random' ? randomPaletteColor() : color,
    });
  }

  if (confirmingDelete) {
    return (
      <ConfirmDialog
        title="Delete activity"
        message={`Deleting "${activity?.title ?? ''}" also removes all logged time for it. This cannot be undone.`}
        confirmLabel="Delete activity"
        onConfirm={onDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    );
  }

  return (
    <Modal title={isEdit ? 'Edit activity' : 'Add activity'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="activity-title">Title of your activity</label>
          <input
            id="activity-title"
            value={title}
            maxLength={LIMITS.titleMax}
            autoComplete="off"
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>

        <fieldset className="field duration-field">
          <legend>Daily goal</legend>
          <div className="duration-inputs">
            <div>
              <label htmlFor="activity-hours">Hours</label>
              <input
                id="activity-hours"
                type="number"
                min={0}
                max={24}
                step={1}
                value={hours}
                onChange={(event) => setHours(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="activity-minutes">Minutes</label>
              <input
                id="activity-minutes"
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

        <fieldset className="field">
          <legend>Label color</legend>
          <div className="color-modes">
            <label className="radio-option">
              <input
                type="radio"
                name="color-mode"
                checked={colorMode === 'choose'}
                onChange={() => setColorMode('choose')}
              />
              Choose color
            </label>
            <label className="radio-option">
              <input
                type="radio"
                name="color-mode"
                checked={colorMode === 'random'}
                onChange={() => setColorMode('random')}
              />
              Random color
            </label>
          </div>

          {colorMode === 'choose' ? (
            <div className="swatches">
              {PALETTE.map((paletteColor) => (
                <button
                  key={paletteColor}
                  type="button"
                  className={`swatch${paletteColor === color ? ' selected' : ''}`}
                  style={{ background: paletteColor }}
                  aria-label={`Color ${paletteColor}`}
                  aria-pressed={paletteColor === color}
                  onClick={() => setColor(paletteColor)}
                />
              ))}
            </div>
          ) : null}
        </fieldset>

        {error ? <p className="field-error">{error}</p> : null}

        <div className="modal-actions">
          <button type="submit" className="primary">
            {isEdit ? 'Save changes' : 'Add activity'}
          </button>
          {isEdit ? (
            <button type="button" className="danger" onClick={() => setConfirmingDelete(true)}>
              Delete
            </button>
          ) : null}
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
