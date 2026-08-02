import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PALETTE } from '../domain/palette';
import type { Activity } from '../domain/schema';
import { ActivityFormModal } from './ActivityFormModal';

const existing: Activity = {
  id: 'a1',
  title: 'Learning guitar',
  targetMinutesPerDay: 90,
  color: PALETTE[4],
  createdAt: '2026-01-01T00:00:00.000Z',
  generalNotes: '',
  entries: [],
};

function renderForm(overrides: Partial<Parameters<typeof ActivityFormModal>[0]> = {}) {
  const props = {
    activity: null as Activity | null,
    onSubmit: vi.fn(),
    onDelete: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<ActivityFormModal {...props} />);
  return props;
}

describe('add mode', () => {
  it('starts empty with an add-oriented title', () => {
    renderForm();
    expect(screen.getByRole('dialog', { name: /add activity/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/title/i)).toHaveValue('');
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
  });

  it('submits title, target minutes, and color', async () => {
    const props = renderForm();

    await userEvent.type(screen.getByLabelText(/title/i), 'Learning Spanish');
    await userEvent.clear(screen.getByLabelText(/hours/i));
    await userEvent.type(screen.getByLabelText(/hours/i), '1');
    await userEvent.clear(screen.getByLabelText(/minutes/i));
    await userEvent.type(screen.getByLabelText(/minutes/i), '15');
    await userEvent.click(screen.getByRole('button', { name: /^add activity$/i }));

    expect(props.onSubmit).toHaveBeenCalledWith({
      title: 'Learning Spanish',
      targetMinutesPerDay: 75,
      color: expect.stringMatching(/^#[0-9a-f]{6}$/i),
    });
  });

  it('rejects an empty title', async () => {
    const props = renderForm();
    await userEvent.click(screen.getByRole('button', { name: /^add activity$/i }));

    expect(await screen.findByText(/title is required/i)).toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a zero target', async () => {
    const props = renderForm();

    await userEvent.type(screen.getByLabelText(/title/i), 'Reading');
    await userEvent.clear(screen.getByLabelText(/hours/i));
    await userEvent.clear(screen.getByLabelText(/minutes/i));
    await userEvent.click(screen.getByRole('button', { name: /^add activity$/i }));

    expect(await screen.findByText(/set a daily goal/i)).toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a target longer than a day', async () => {
    const props = renderForm();

    await userEvent.type(screen.getByLabelText(/title/i), 'Reading');
    await userEvent.clear(screen.getByLabelText(/hours/i));
    await userEvent.type(screen.getByLabelText(/hours/i), '25');
    await userEvent.click(screen.getByRole('button', { name: /^add activity$/i }));

    expect(await screen.findByText(/cannot exceed 24 hours/i)).toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('picks a palette color when choosing random', async () => {
    const onSubmit = vi.fn();
    renderForm({ onSubmit });

    await userEvent.type(screen.getByLabelText(/title/i), 'Reading');
    await userEvent.click(screen.getByRole('radio', { name: /random color/i }));
    await userEvent.click(screen.getByRole('button', { name: /^add activity$/i }));

    const submitted = onSubmit.mock.calls[0]![0] as { color: string };
    expect(PALETTE).toContain(submitted.color);
  });

  it('lets the user pick a specific palette color', async () => {
    const props = renderForm();

    await userEvent.type(screen.getByLabelText(/title/i), 'Reading');
    await userEvent.click(screen.getByRole('radio', { name: /choose color/i }));
    await userEvent.click(screen.getByRole('button', { name: `Color ${PALETTE[6]}` }));
    await userEvent.click(screen.getByRole('button', { name: /^add activity$/i }));

    expect(props.onSubmit).toHaveBeenCalledWith(expect.objectContaining({ color: PALETTE[6] }));
  });
});

describe('edit mode', () => {
  it('prefills every field from the activity', () => {
    renderForm({ activity: existing });

    expect(screen.getByRole('dialog', { name: /edit activity/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/title/i)).toHaveValue('Learning guitar');
    expect(screen.getByLabelText(/hours/i)).toHaveValue(1);
    expect(screen.getByLabelText(/minutes/i)).toHaveValue(30);
  });

  it('submits the edited values', async () => {
    const props = renderForm({ activity: existing });

    await userEvent.clear(screen.getByLabelText(/title/i));
    await userEvent.type(screen.getByLabelText(/title/i), 'Classical guitar');
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(props.onSubmit).toHaveBeenCalledWith({
      title: 'Classical guitar',
      targetMinutesPerDay: 90,
      color: existing.color,
    });
  });

  it('requires confirmation before deleting', async () => {
    const props = renderForm({ activity: existing });

    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    expect(props.onDelete).not.toHaveBeenCalled();
    expect(screen.getByText(/all logged time/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /delete activity/i }));
    expect(props.onDelete).toHaveBeenCalledTimes(1);
  });

  it('keeps the activity when the deletion is cancelled', async () => {
    const props = renderForm({ activity: existing });

    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    await userEvent.click(screen.getByRole('button', { name: /^cancel$/i }));

    expect(props.onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: /edit activity/i })).toBeInTheDocument();
  });
});
