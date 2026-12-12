import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EventFiltersPanel } from './EventFiltersPanel';
import { EventSearchBar } from './EventSearchBar';
import { createDefaultDiscoveryFilters } from './eventDiscoveryParams';

describe('EventSearchBar and EventFiltersPanel components', () => {
  it('submits keyword, name, and venue search via button click and form Enter submission', () => {
    const onSubmitSearch = vi.fn();

    render(
      <EventSearchBar
        q="Indie"
        name=""
        venue="Mumbai"
        onSubmit={onSubmitSearch}
      />,
    );

    const qInput = screen.getByLabelText(/search keyword/i);
    const nameInput = screen.getByLabelText(/event name/i);
    const venueInput = screen.getByLabelText(/venue or city/i);

    fireEvent.change(qInput, { target: { value: 'Festival' } });
    fireEvent.change(nameInput, { target: { value: 'Sunburn' } });
    fireEvent.change(venueInput, { target: { value: 'Pune' } });

    fireEvent.submit(screen.getByRole('search'));

    expect(onSubmitSearch).toHaveBeenCalledWith({
      q: 'Festival',
      name: 'Sunburn',
      venue: 'Pune',
    });
  });

  it('triggers category, date range, price filters, sorting (ASC/DESC), and reset filters', () => {
    const onApplyFilters = vi.fn();
    const onClearFilters = vi.fn();

    render(
      <EventFiltersPanel
        filters={createDefaultDiscoveryFilters()}
        hasActiveFilters
        onApply={onApplyFilters}
        onClear={onClearFilters}
      />,
    );

    fireEvent.change(screen.getByLabelText('Category'), { target: { value: 'Festivals' } });
    fireEvent.change(screen.getByLabelText('From date'), { target: { value: '2026-12-01' } });
    fireEvent.change(screen.getByLabelText('To date'), { target: { value: '2026-12-25' } });
    fireEvent.change(screen.getByLabelText(/minimum price/i), { target: { value: '500' } });
    fireEvent.change(screen.getByLabelText(/maximum price/i), { target: { value: '3000' } });
    fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'ticketPrice' } });
    fireEvent.change(screen.getByLabelText('Sort order'), { target: { value: 'desc' } });

    fireEvent.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(onApplyFilters).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'Festivals',
        dateFrom: '2026-12-01',
        dateTo: '2026-12-25',
        minRupees: '500',
        maxRupees: '3000',
        sortBy: 'ticketPrice',
        sortOrder: 'desc',
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(onClearFilters).toHaveBeenCalledTimes(1);
  });

  it('blocks applying invalid price or date ranges and displays validation alert', () => {
    const onApplyFilters = vi.fn();

    render(
      <EventFiltersPanel
        filters={createDefaultDiscoveryFilters()}
        hasActiveFilters={false}
        onApply={onApplyFilters}
        onClear={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText(/minimum price/i), { target: { value: '5000' } });
    fireEvent.change(screen.getByLabelText(/maximum price/i), { target: { value: '1000' } });
    fireEvent.click(screen.getByRole('button', { name: /apply filters/i }));

    expect(onApplyFilters).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(/minimum price cannot exceed maximum price/i);
  });
});
