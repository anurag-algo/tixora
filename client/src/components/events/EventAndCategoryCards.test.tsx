import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import type { PublicDiscoveryEvent } from '../../types/event';
import { CategoryCard } from './CategoryCard';
import { EventCard } from './EventCard';

const SAMPLE_LIVE_EVENT: PublicDiscoveryEvent = {
  id: '33333333-3333-3333-3333-333333333333',
  code: 'EVT-2026-BLR',
  name: 'Arijit Singh Live in Bengaluru',
  description: 'Full orchestra arena concert',
  venue: 'Nice Grounds · Bengaluru',
  category: 'Concerts',
  eventDateTime: '2026-12-19T14:30:00.000Z',
  ticketPrice: '299900',
  totalSeats: 1000,
  availableSeats: 14,
  status: 'PUBLISHED',
};

describe('EventCard and CategoryCard shared components', () => {
  it('renders EventCard with Stitch layout, INR starting price, and low-seat badge', () => {
    render(
      <MemoryRouter>
        <EventCard event={SAMPLE_LIVE_EVENT} />
      </MemoryRouter>,
    );

    expect(screen.getByText('Concerts')).toBeInTheDocument();
    expect(screen.getByText('Selling Fast')).toBeInTheDocument();
    expect(screen.getByText('SAT, DEC 19 · 8:00 PM')).toBeInTheDocument();
    expect(screen.getByText('Arijit Singh Live in Bengaluru')).toBeInTheDocument();
    expect(screen.getByText('Nice Grounds · Bengaluru')).toBeInTheDocument();
    expect(screen.getByText('From ₹2,999')).toBeInTheDocument();
    expect(screen.getByRole('img')).toHaveAttribute('src', '/images/hero-spotlight.jpg');

    const ticketLink = screen.getByRole('link', { name: /get tickets/i });
    expect(ticketLink).toHaveAttribute('href', `/events/${SAMPLE_LIVE_EVENT.id}`);
  });

  it('clearly isolates sample preview cards from live ticket booking navigation', () => {
    render(
      <MemoryRouter>
        <EventCard event={SAMPLE_LIVE_EVENT} isSamplePreview />
      </MemoryRouter>,
    );

    expect(screen.getByText('Sample Preview')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /get tickets/i })).not.toBeInTheDocument();
  });

  it('triggers CategoryCard click handler and reflects active selection state', () => {
    const onSelect = vi.fn();

    render(
      <CategoryCard
        category="Festivals"
        icon="festival"
        subtitle="Weekend lineups"
        isActive
        accentTone="coral"
        onSelect={onSelect}
      />,
    );

    const button = screen.getByRole('button', { name: /festivals/i });
    expect(button).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledWith('Festivals');
  });
});
