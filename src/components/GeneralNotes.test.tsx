import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { LIMITS } from '../domain/schema';
import { GeneralNotes } from './GeneralNotes';

describe('GeneralNotes', () => {
  it('shows the current notes', () => {
    render(<GeneralNotes notes={'1. To buy a book\n2. Start chapter one'} onChange={vi.fn()} />);
    expect(screen.getByLabelText(/general notes/i)).toHaveValue(
      '1. To buy a book\n2. Start chapter one',
    );
  });

  it('reports one change per keystroke', async () => {
    const onChange = vi.fn();
    render(<GeneralNotes notes="" onChange={onChange} />);

    await userEvent.type(screen.getByLabelText(/general notes/i), 'Buy');

    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it('accumulates typed text when the parent stores what it reports', async () => {
    function Stateful() {
      const [notes, setNotes] = useState('');
      return <GeneralNotes notes={notes} onChange={setNotes} />;
    }

    render(<Stateful />);

    await userEvent.type(screen.getByLabelText(/general notes/i), 'Buy a book');

    expect(screen.getByLabelText(/general notes/i)).toHaveValue('Buy a book');
  });

  it('caps the length at the schema limit', () => {
    render(<GeneralNotes notes="" onChange={vi.fn()} />);
    expect(screen.getByLabelText(/general notes/i)).toHaveAttribute(
      'maxlength',
      String(LIMITS.generalNotesMax),
    );
  });
});
