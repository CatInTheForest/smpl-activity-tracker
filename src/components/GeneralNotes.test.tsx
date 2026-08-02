import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { LIMITS } from '../domain/schema';
import { GeneralNotes } from './GeneralNotes';

function editor() {
  return screen.getByLabelText(/general notes/i);
}

async function startEditing() {
  await userEvent.click(screen.getByRole('button', { name: /edit notes/i }));
}

describe('reading', () => {
  it('shows the notes without an editor', () => {
    render(<GeneralNotes notes={'1. Buy a book\n2. Chapter one'} onChange={vi.fn()} />);

    expect(screen.getByText(/1\. Buy a book/)).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
  });

  it('renders the markers as formatting rather than as text', () => {
    render(<GeneralNotes notes="read **chapter one** and *relax*" onChange={vi.fn()} />);

    expect(screen.getByText('chapter one').tagName).toBe('STRONG');
    expect(screen.getByText('relax').tagName).toBe('EM');
    expect(screen.queryByText(/\*\*/)).not.toBeInTheDocument();
  });

  it('renders markup in notes as text, never as HTML', () => {
    render(<GeneralNotes notes="<img src=x onerror=alert(1)>" onChange={vi.fn()} />);

    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });
});

describe('editing', () => {
  it('reveals the editor and switches the button to Done', async () => {
    render(<GeneralNotes notes="Practice scales" onChange={vi.fn()} />);
    await startEditing();

    expect(editor()).toHaveValue('Practice scales');
    expect(screen.getByRole('button', { name: /done/i })).toBeInTheDocument();
  });

  it('reports one change per keystroke', async () => {
    const onChange = vi.fn();
    render(<GeneralNotes notes="" onChange={onChange} />);
    await startEditing();

    await userEvent.type(editor(), 'Buy');

    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it('accumulates typed text when the parent stores what it reports', async () => {
    function Stateful() {
      const [notes, setNotes] = useState('');
      return <GeneralNotes notes={notes} onChange={setNotes} />;
    }

    render(<Stateful />);
    await startEditing();
    await userEvent.type(editor(), 'Buy a book');

    expect(editor()).toHaveValue('Buy a book');
  });

  it('caps the length at the schema limit', async () => {
    render(<GeneralNotes notes="" onChange={vi.fn()} />);
    await startEditing();

    expect(editor()).toHaveAttribute('maxlength', String(LIMITS.generalNotesMax));
  });

  it('returns to reading, with the formatting applied', async () => {
    render(<GeneralNotes notes="read **chapter one**" onChange={vi.fn()} />);

    await startEditing();
    await userEvent.click(screen.getByRole('button', { name: /done/i }));

    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.getByText('chapter one').tagName).toBe('STRONG');
  });
});

describe('the formatting controls', () => {
  it('appear only while editing', async () => {
    render(<GeneralNotes notes="" onChange={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Bold' })).not.toBeInTheDocument();

    await startEditing();
    expect(screen.getByRole('button', { name: 'Bold' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Italic' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Underline' })).toBeInTheDocument();
  });

  it('wraps the selected words', async () => {
    function Stateful() {
      const [notes, setNotes] = useState('read chapter one');
      return <GeneralNotes notes={notes} onChange={setNotes} />;
    }

    render(<Stateful />);
    await startEditing();

    const textarea = editor() as HTMLTextAreaElement;
    textarea.setSelectionRange(5, 16);
    await userEvent.click(screen.getByRole('button', { name: 'Bold' }));

    expect(editor()).toHaveValue('read **chapter one**');
  });

  it('removes the markers when the words are already wrapped', async () => {
    function Stateful() {
      const [notes, setNotes] = useState('read **chapter one**');
      return <GeneralNotes notes={notes} onChange={setNotes} />;
    }

    render(<Stateful />);
    await startEditing();

    const textarea = editor() as HTMLTextAreaElement;
    textarea.setSelectionRange(7, 18);
    await userEvent.click(screen.getByRole('button', { name: 'Bold' }));

    expect(editor()).toHaveValue('read chapter one');
  });
});
