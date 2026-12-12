import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState, ErrorState, EventGridSkeleton } from './StateFeedback';

describe('StateFeedback shared components', () => {
  it('renders accessible loading skeletons for event grids', () => {
    render(<EventGridSkeleton count={3} />);

    const status = screen.getByRole('status', { name: /loading events/i });
    expect(status).toHaveAttribute('aria-busy', 'true');
    expect(screen.getAllByTestId('event-card-skeleton')).toHaveLength(3);
  });

  it('renders API error state with retry action', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <ErrorState
        title="Unable to load live events"
        description="Server connection timed out."
        onRetry={onRetry}
      />,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Unable to load live events')).toBeInTheDocument();
    expect(screen.getByText('Server connection timed out.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('renders empty state with optional reset action', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();

    render(
      <EmptyState
        title="No matching events found"
        description="Try clearing your search or choosing another city."
        actionLabel="Reset filters"
        onAction={onAction}
      />,
    );

    expect(screen.getByText('No matching events found')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
