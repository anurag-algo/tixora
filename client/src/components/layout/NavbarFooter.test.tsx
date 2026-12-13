import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { useAuthStore } from '../../store/authStore';
import { PromoBannerSection } from '../../features/home/PromoBannerSection';
import { Footer } from './Footer';
import { Navbar } from './Navbar';

function renderNavbar() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <Navbar />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Navbar and Footer shared layout components', () => {
  beforeEach(() => {
    useAuthStore.getState().reset();
  });

  it('renders brand identity, navigation links, auth actions, and toggles mobile drawer', () => {
    renderNavbar();

    expect(screen.getByText('Tixora')).toBeInTheDocument();
    expect(screen.getByText('Every Event. One Ticket Away.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Categories' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'My Bookings' })).toBeInTheDocument();

    const toggleButton = screen.getByRole('button', { name: /toggle navigation menu/i });
    expect(toggleButton).toHaveAttribute('aria-expanded', 'false');

    const drawer = document.getElementById('mobile-nav-drawer');
    expect(drawer).toHaveAttribute('hidden');

    fireEvent.click(toggleButton);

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

  it('renders role-based navigation links for USER and ADMIN sessions', () => {
    useAuthStore.getState().setSession('user-jwt', {
      id: '1',
      name: 'Ananya',
      email: 'ananya@example.com',
      role: 'USER',
      createdAt: '2026-12-01T00:00:00.000Z',
    });

    const { rerender } = renderNavbar();
    expect(screen.getAllByRole('link', { name: 'My Bookings' }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /ananya/i }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: 'Admin Console' })).not.toBeInTheDocument();

    act(() => {
      useAuthStore.getState().setSession('admin-jwt', {
        id: '2',
        name: 'Vikram Admin',
        email: 'admin@example.com',
        role: 'ADMIN',
        createdAt: '2026-12-01T00:00:00.000Z',
      });
    });

    rerender(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <MemoryRouter>
          <Navbar />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(screen.getAllByRole('link', { name: 'Admin Console' }).length).toBeGreaterThan(0);
  });

  it('hides Sign In and Create Account CTAs in Footer and PromoBannerSection when user is authenticated', () => {
    useAuthStore.getState().setSession('user-jwt', {
      id: '1',
      name: 'Ananya',
      email: 'ananya@example.com',
      role: 'USER',
      createdAt: '2026-12-01T00:00:00.000Z',
    });

    const { rerender } = render(
      <MemoryRouter>
        <PromoBannerSection />
        <Footer />
      </MemoryRouter>,
    );

    expect(screen.queryByRole('link', { name: /create free account/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^create account$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^sign in$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view my bookings/i })).toHaveAttribute(
      'href',
      '/my-bookings',
    );
    expect(screen.getByRole('link', { name: /^profile$/i })).toHaveAttribute('href', '/profile');

    act(() => {
      useAuthStore.getState().setSession('admin-jwt', {
        id: '2',
        name: 'Vikram Admin',
        email: 'admin@example.com',
        role: 'ADMIN',
        createdAt: '2026-12-01T00:00:00.000Z',
      });
    });

    rerender(
      <MemoryRouter>
        <PromoBannerSection />
        <Footer />
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /open admin console/i })).toHaveAttribute(
      'href',
      '/admin',
    );
  });
});
