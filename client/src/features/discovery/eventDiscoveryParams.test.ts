import { describe, expect, it } from 'vitest';
import {
  buildDiscoverySearchParams,
  createDefaultDiscoveryFilters,
  hasActiveDiscoveryFilters,
  parseDiscoverySearchParams,
  toBackendSearchParams,
  validateDiscoveryFilters,
} from './eventDiscoveryParams';

describe('eventDiscoveryParams URL serialization, validation, and backend mapping', () => {
  it('parses URLSearchParams with defaults and allowlists valid sort fields only', () => {
    const params = new URLSearchParams({
      q: 'indie',
      name: 'Acoustic',
      venue: 'Mumbai',
      category: 'Concerts',
      dateFrom: '2026-12-01',
      dateTo: '2026-12-31',
      minRupees: '500',
      maxRupees: '2500',
      sortBy: 'ticketPrice',
      sortOrder: 'DESC',
      page: '2',
    });

    const parsed = parseDiscoverySearchParams(params);
    expect(parsed).toEqual({
      q: 'indie',
      name: 'Acoustic',
      venue: 'Mumbai',
      category: 'Concerts',
      dateFrom: '2026-12-01',
      dateTo: '2026-12-31',
      minRupees: '500',
      maxRupees: '2500',
      sortBy: 'ticketPrice',
      sortOrder: 'desc',
      page: 2,
      limit: 9,
    });

    const invalidSortParams = new URLSearchParams({
      sortBy: 'secretInternalField',
      sortOrder: 'INVALID',
      page: '-3',
    });
    const fallback = parseDiscoverySearchParams(invalidSortParams);
    expect(fallback.sortBy).toBe('eventDateTime');
    expect(fallback.sortOrder).toBe('asc');
    expect(fallback.page).toBe(1);
  });

  it('builds minimal URLSearchParams omitting default and blank values', () => {
    const filters = createDefaultDiscoveryFilters();
    expect(buildDiscoverySearchParams(filters).toString()).toBe('');

    const configured = {
      ...filters,
      q: 'Sunburn',
      venue: 'Bengaluru',
      sortBy: 'name' as const,
      sortOrder: 'desc' as const,
      page: 3,
    };
    const qs = buildDiscoverySearchParams(configured);
    expect(qs.get('q')).toBe('Sunburn');
    expect(qs.get('venue')).toBe('Bengaluru');
    expect(qs.get('sortBy')).toBe('name');
    expect(qs.get('sortOrder')).toBe('desc');
    expect(qs.get('page')).toBe('3');
    expect(qs.has('category')).toBe(false);
  });

  it('validates date ranges and INR price ranges before backend API calls', () => {
    const valid = validateDiscoveryFilters({
      ...createDefaultDiscoveryFilters(),
      dateFrom: '2026-12-01',
      dateTo: '2026-12-10',
      minRupees: '500',
      maxRupees: '2000',
    });
    expect(valid.valid).toBe(true);
    expect(valid.errors).toEqual({});

    const badDates = validateDiscoveryFilters({
      ...createDefaultDiscoveryFilters(),
      dateFrom: '2026-12-20',
      dateTo: '2026-12-10',
    });
    expect(badDates.valid).toBe(false);
    expect(badDates.errors.dateRange).toMatch(/start date/i);

    const badPrices = validateDiscoveryFilters({
      ...createDefaultDiscoveryFilters(),
      minRupees: '3000',
      maxRupees: '1000',
    });
    expect(badPrices.valid).toBe(false);
    expect(badPrices.errors.priceRange).toMatch(/minimum price/i);

    const malformedPrice = validateDiscoveryFilters({
      ...createDefaultDiscoveryFilters(),
      minRupees: '-10',
    });
    expect(malformedPrice.valid).toBe(false);
    expect(malformedPrice.errors.priceRange).toMatch(/valid non-negative/i);
  });

  it('maps discovery filters into exact backend API search parameters including paise strings', () => {
    const filters = {
      ...createDefaultDiscoveryFilters(),
      q: 'Concert',
      name: 'Symphony',
      venue: 'Mumbai',
      category: 'Concerts',
      dateFrom: '2026-12-15',
      dateTo: '2026-12-20',
      minRupees: '499.50',
      maxRupees: '2500',
      sortBy: 'ticketPrice' as const,
      sortOrder: 'desc' as const,
      page: 2,
      limit: 9,
    };

    expect(hasActiveDiscoveryFilters(filters)).toBe(true);
    const apiParams = toBackendSearchParams(filters);

    expect(apiParams.q).toBe('Concert');
    expect(apiParams.name).toBe('Symphony');
    expect(apiParams.venue).toBe('Mumbai');
    expect(apiParams.category).toBe('Concerts');
    expect(apiParams.minPrice).toBe('49950');
    expect(apiParams.maxPrice).toBe('250000');
    expect(apiParams.dateFrom).toBe(new Date('2026-12-15T00:00:00.000+05:30').toISOString());
    expect(apiParams.dateTo).toBe(new Date('2026-12-20T23:59:59.999+05:30').toISOString());
    expect(apiParams.sortBy).toBe('ticketPrice');
    expect(apiParams.sortOrder).toBe('desc');
    expect(apiParams.page).toBe(2);
    expect(apiParams.limit).toBe(9);
  });
});
