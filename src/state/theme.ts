/**
 * Which chassis the instrument wears. This is a per-browser preference, not
 * tracked data, so it lives in localStorage rather than in the user's file:
 * a theme should not travel with the data or mark the file as unsaved.
 */
export type Theme = 'panel' | 'studio';

const STORAGE_KEY = 'dream-tracker/theme';

export const THEMES: readonly { id: Theme; label: string }[] = [
  { id: 'panel', label: 'Panel' },
  { id: 'studio', label: 'Studio' },
];

function isTheme(value: unknown): value is Theme {
  return value === 'panel' || value === 'studio';
}

export function readStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isTheme(stored)) return stored;
  } catch {
    // Storage disabled; the default is fine.
  }
  return 'panel';
}

export function storeTheme(theme: Theme): void {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Not being able to remember the choice is not worth an error.
  }
}

/** 'panel' is the default in tokens.css, so it carries no attribute. */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (theme === 'panel') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
}
