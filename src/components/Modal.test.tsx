import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal';

describe('Modal', () => {
  it('renders its title and children', () => {
    render(
      <Modal title="Add activity" onClose={vi.fn()}>
        <p>Body content</p>
      </Modal>,
    );

    expect(screen.getByRole('dialog', { name: 'Add activity' })).toBeInTheDocument();
    expect(screen.getByText('Body content')).toBeInTheDocument();
  });

  it('closes on the close button', async () => {
    const onClose = vi.fn();
    render(
      <Modal title="Add activity" onClose={onClose}>
        body
      </Modal>,
    );

    await userEvent.click(screen.getByRole('button', { name: /close/i }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape', async () => {
    const onClose = vi.fn();
    render(
      <Modal title="Add activity" onClose={onClose}>
        body
      </Modal>,
    );

    await userEvent.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the backdrop is clicked but not when the panel is', async () => {
    const onClose = vi.fn();
    render(
      <Modal title="Add activity" onClose={onClose}>
        body
      </Modal>,
    );

    await userEvent.click(screen.getByText('body'));
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByTestId('modal-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('moves focus into the dialog on mount', () => {
    render(
      <Modal title="Add activity" onClose={vi.fn()}>
        body
      </Modal>,
    );
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
  });
});
