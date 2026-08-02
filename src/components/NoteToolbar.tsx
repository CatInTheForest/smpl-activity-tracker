import type { RefObject } from 'react';
import { MARKER_BOLD, MARKER_ITALIC, MARKER_UNDERLINE, toggleMarker } from '../domain/richText';
import './NoteToolbar.css';

interface NoteToolbarProps {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  value: string;
  onChange: (next: string) => void;
}

const CONTROLS = [
  { marker: MARKER_BOLD, label: 'Bold', glyph: 'B', className: 'note-bold' },
  { marker: MARKER_ITALIC, label: 'Italic', glyph: 'I', className: 'note-italic' },
  { marker: MARKER_UNDERLINE, label: 'Underline', glyph: 'U', className: 'note-underline' },
] as const;

export function NoteToolbar({ textareaRef, value, onChange }: NoteToolbarProps) {
  function apply(marker: string) {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const result = toggleMarker(value, textarea.selectionStart, textarea.selectionEnd, marker);
    onChange(result.text);

    // Restore the selection after React has written the new value.
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(result.selectionStart, result.selectionEnd);
    });
  }

  return (
    <div className="note-toolbar" role="group" aria-label="Formatting">
      {CONTROLS.map((control) => (
        <button
          key={control.label}
          type="button"
          className={`note-format ${control.className}`}
          aria-label={control.label}
          title={`${control.label} (${control.marker}text${control.marker})`}
          onClick={() => apply(control.marker)}
        >
          {control.glyph}
        </button>
      ))}
    </div>
  );
}
