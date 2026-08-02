import type { CSSProperties } from 'react';
import { PALETTE } from '../domain/palette';
import './ContributionChart.css';
import './EmptyState.css';

type CellStyle = CSSProperties & { '--cell-color': string };

interface EmptyStateProps {
  onAdd: () => void;
}

const COLUMNS = 14;
const ROWS = 7;
/** Where the single lit pad sits: mid-grid, so it reads as "today". */
const LIT_INDEX = ROWS * 7 + 3;

/**
 * An unlit pad bank. The device is powered and waiting, which is a truer empty
 * state than an apology: it shows exactly what the user is about to get.
 */
function PadBank() {
  const cells = Array.from({ length: COLUMNS * ROWS }, (_, index) => index);

  return (
    <div className="pad-bank" aria-hidden="true">
      {cells.map((index) => (
        <span
          key={index}
          className="chart-cell pad-bank-cell"
          data-level={index === LIT_INDEX ? 4 : 0}
          style={{ '--cell-color': PALETTE[0] } as CellStyle}
        />
      ))}
    </div>
  );
}

export function EmptyState({ onAdd }: EmptyStateProps) {
  return (
    <section className="empty-state">
      <div className="empty-panel">
        <PadBank />

        <p className="label empty-eyebrow">No activities loaded</p>
        <h1 className="empty-title">Track your first activity</h1>
        <p className="empty-body">
          Pick something you want to do most days, set a daily goal, and log the time you actually
          spend. Every day you show up lights up a square.
        </p>

        <button type="button" className="primary rec empty-action" onClick={onAdd}>
          Add your first activity
        </button>
      </div>
    </section>
  );
}
