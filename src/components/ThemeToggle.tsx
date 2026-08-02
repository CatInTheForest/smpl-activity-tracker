import { useState } from 'react';
import { THEMES, applyTheme, readStoredTheme, storeTheme, type Theme } from '../state/theme';
import './ThemeToggle.css';

/** A two-position chassis switch, styled after a hardware selector. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => readStoredTheme());

  function choose(next: Theme) {
    setTheme(next);
    applyTheme(next);
    storeTheme(next);
  }

  return (
    <div className="theme-toggle" role="group" aria-label="Appearance">
      {THEMES.map((option) => (
        <button
          key={option.id}
          type="button"
          className={`theme-option${option.id === theme ? ' selected' : ''}`}
          aria-pressed={option.id === theme}
          onClick={() => choose(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
