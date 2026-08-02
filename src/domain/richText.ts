/**
 * A deliberately small formatting vocabulary for notes: bold, italic and
 * underline. It is parsed into runs and rendered as React elements, so no HTML
 * is ever constructed from user text and the file stays readable in any editor.
 *
 * Underline has no Markdown equivalent, so `__x__` means underline here rather
 * than the bold it would mean in strict Markdown.
 */
export interface TextRun {
  text: string;
  bold?: true;
  italic?: true;
  underline?: true;
}

type StyleKey = 'bold' | 'italic' | 'underline';

/** Longest delimiters first, so `**` is never mistaken for `*`. */
const MARKERS: readonly { delimiter: string; style: StyleKey }[] = [
  { delimiter: '**', style: 'bold' },
  { delimiter: '__', style: 'underline' },
  { delimiter: '*', style: 'italic' },
];

export const MARKER_BOLD = '**';
export const MARKER_ITALIC = '*';
export const MARKER_UNDERLINE = '__';

function parseLine(input: string, active: Partial<Record<StyleKey, true>>): TextRun[] {
  const runs: TextRun[] = [];
  let plain = '';

  const flush = () => {
    if (plain.length > 0) {
      runs.push({ text: plain, ...active });
      plain = '';
    }
  };

  let index = 0;
  while (index < input.length) {
    // A marker already in effect cannot open again, so `**a *b* c**` nests.
    const marker = MARKERS.find(
      (candidate) => !active[candidate.style] && input.startsWith(candidate.delimiter, index),
    );

    const contentStart = marker ? index + marker.delimiter.length : -1;
    const closeAt = marker ? input.indexOf(marker.delimiter, contentStart) : -1;

    if (marker && closeAt > contentStart) {
      flush();
      const inner = input.slice(contentStart, closeAt);
      runs.push(...parseLine(inner, { ...active, [marker.style]: true }));
      index = closeAt + marker.delimiter.length;
      continue;
    }

    // No marker, or nothing closes it: the character is literal.
    plain += input[index];
    index += 1;
  }

  flush();
  return runs;
}

/** One array of runs per line. Markers never span a line break. */
export function parseRichText(text: string): TextRun[][] {
  return text.split('\n').map((line) => parseLine(line, {}));
}

export interface MarkerToggle {
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

/**
 * Adds the marker around the selection, or strips it when it is already there.
 * Returns where the selection should land so the caret does not jump.
 */
export function toggleMarker(
  text: string,
  selectionStart: number,
  selectionEnd: number,
  delimiter: string,
): MarkerToggle {
  const width = delimiter.length;
  const selected = text.slice(selectionStart, selectionEnd);

  // Selected the markers as well: "**word**" with the asterisks included.
  if (
    selected.length >= width * 2 &&
    selected.startsWith(delimiter) &&
    selected.endsWith(delimiter)
  ) {
    const inner = selected.slice(width, -width);
    return {
      text: text.slice(0, selectionStart) + inner + text.slice(selectionEnd),
      selectionStart,
      selectionEnd: selectionStart + inner.length,
    };
  }

  // Selected just the words, with the markers sitting immediately outside.
  const before = text.slice(selectionStart - width, selectionStart);
  const after = text.slice(selectionEnd, selectionEnd + width);
  if (before === delimiter && after === delimiter) {
    return {
      text: text.slice(0, selectionStart - width) + selected + text.slice(selectionEnd + width),
      selectionStart: selectionStart - width,
      selectionEnd: selectionEnd - width,
    };
  }

  return {
    text:
      text.slice(0, selectionStart) + delimiter + selected + delimiter + text.slice(selectionEnd),
    selectionStart: selectionStart + width,
    selectionEnd: selectionEnd + width,
  };
}
