import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

describe('Navbar and Footer shared layout components', () => {
  it('renders brand identity, navigation links, auth actions, and toggles mobile drawer', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>,
    );

    expect(screen.getByText('Tixora')).toBeInTheDocument();
    expect(screen.getByText('Every Event. One Ticket Away.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Categories' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My Bookings' })).toBeInTheDocument();

    const toggleButton = screen.getByRole('button', { name: /toggle navigation menu/i });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');

    const drawer = document.getElementById('mobile-nav-drawer');
    expect(drawer).toHaveAttribute('hidden');

    await user.click(toggleButton);

    expect(toggleButton).toHaveAttribute('aria-expanded', 'true');
    expect(drawer).not.toHaveAttribute('hidden');
  });

  it('renders Footer columns without unsupported ticket transfer or wallet pass claims', () => {
    render(
      <MemoryRouter>
        <Footer />
      </MemoryRouter>,
    );

    expect(screen.getByText('Discover')).toBeInTheDocument();
    expect(screen.getByText('Account')).toBeInTheDocument();
    expect(screen.getByText('Organizers')).toBeInTheDocument();
    expect(screen.getByText(/© 2026 Tixora/i)).toBeInTheDocument();
    expect(screen.queryByText(/mobile passes/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/ticket transfer/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/wallet/i)).not.toBeInTheDocument();
  });
});
