import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { todayIso } from '../domain/calendar';
import type { Entry } from '../domain/schema';
import { ActivityMeterModal } from './ActivityMeterModal';

const existing: Entry = {
  id: 'e1',
  date: '2026-03-10',
  timeOfDay: '19:30',
  minutes: 75,
  note: 'Chords practice',
};

function renderMeter(overrides: Partial<Parameters<typeof ActivityMeterModal>[0]> = {}) {
  const props = {
    entry: null as Entry | null,
    defaultDate: undefined as string | undefined,
    onSubmit: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<ActivityMeterModal {...props} />);
  return props;
}

describe('add mode', () => {
  it('defaults the date to today', () => {
    renderMeter();
    expect(screen.getByLabelText(/^date$/i)).toHaveValue(todayIso());
  });

  it('uses the provided default date instead', () => {
    renderMeter({ defaultDate: '2026-02-14' });
    expect(screen.getByLabelText(/^date$/i)).toHaveValue('2026-02-14');
  });

  it('submits date, duration, and note', async () => {
    const props = renderMeter({ defaultDate: '2026-02-14' });

    await userEvent.clear(screen.getByLabelText(/^hours$/i));
    await userEvent.type(screen.getByLabelText(/^hours$/i), '1');
    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.type(screen.getByLabelText(/minutes spent/i), '20');
    await userEvent.type(screen.getByLabelText(/notes/i), 'Good session');
    await userEvent.click(screen.getByRole('button', { name: /add session/i }));

    expect(props.onSubmit).toHaveBeenCalledWith({
      date: '2026-02-14',
      timeOfDay: undefined,
      minutes: 80,
      note: 'Good session',
    });
  });

  it('includes the time of day when given', async () => {
    const props = renderMeter({ defaultDate: '2026-02-14' });

    await userEvent.type(screen.getByLabelText(/time of day/i), '19:30');
    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.type(screen.getByLabelText(/minutes spent/i), '30');
    await userEvent.click(screen.getByRole('button', { name: /add session/i }));

    expect(props.onSubmit).toHaveBeenCalledWith(expect.objectContaining({ timeOfDay: '19:30' }));
  });

  it('rejects a zero duration', async () => {
    const props = renderMeter({ defaultDate: '2026-02-14' });

    await userEvent.clear(screen.getByLabelText(/^hours$/i));
    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.click(screen.getByRole('button', { name: /add session/i }));

    expect(await screen.findByText(/how long the session lasted/i)).toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a duration longer than a day', async () => {
    const props = renderMeter({ defaultDate: '2026-02-14' });

    await userEvent.clear(screen.getByLabelText(/^hours$/i));
    await userEvent.type(screen.getByLabelText(/^hours$/i), '25');
    await userEvent.click(screen.getByRole('button', { name: /add session/i }));

    expect(await screen.findByText(/cannot exceed 24 hours/i)).toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a future date', async () => {
    const props = renderMeter();

    const future = new Date();
    future.setFullYear(future.getFullYear() + 1);
    const futureIso = `${future.getFullYear()}-01-01`;

    await userEvent.clear(screen.getByLabelText(/^date$/i));
    await userEvent.type(screen.getByLabelText(/^date$/i), futureIso);
    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.type(screen.getByLabelText(/minutes spent/i), '30');
    await userEvent.click(screen.getByRole('button', { name: /add session/i }));

    expect(await screen.findByText(/cannot log time in the future/i)).toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('caps the date input at today', () => {
    renderMeter();
    expect(screen.getByLabelText(/^date$/i)).toHaveAttribute('max', todayIso());
  });

  it('omits an empty note rather than storing a blank string', async () => {
    const props = renderMeter({ defaultDate: '2026-02-14' });

    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.type(screen.getByLabelText(/minutes spent/i), '30');
    await userEvent.click(screen.getByRole('button', { name: /add session/i }));

    expect(props.onSubmit).toHaveBeenCalledWith(expect.objectContaining({ note: undefined }));
  });
});

describe('edit mode', () => {
  it('prefills all fields and renames the submit button', () => {
    renderMeter({ entry: existing });

    expect(screen.getByLabelText(/^date$/i)).toHaveValue('2026-03-10');
    expect(screen.getByLabelText(/time of day/i)).toHaveValue('19:30');
    expect(screen.getByLabelText(/^hours$/i)).toHaveValue(1);
    expect(screen.getByLabelText(/minutes spent/i)).toHaveValue(15);
    expect(screen.getByLabelText(/notes/i)).toHaveValue('Chords practice');
    expect(screen.getByRole('button', { name: /save session/i })).toBeInTheDocument();
  });
});
