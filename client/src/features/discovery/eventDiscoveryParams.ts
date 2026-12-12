import type { EventSortBy, SearchPublishedEventsParams, SortOrder } from '../../types/event';
import { rupeesInputToPaiseString } from '../../utils/currency';

export const ALLOWED_SORT_BY: readonly EventSortBy[] = ['eventDateTime', 'ticketPrice', 'name'];
export const DEFAULT_EXPLORE_LIMIT = 9;

export interface EventDiscoveryFilters {
  q: string;
  name: string;
  venue: string;
  category: string;
  dateFrom: string;
  dateTo: string;
  minRupees: string;
  maxRupees: string;
  sortBy: EventSortBy;
  sortOrder: SortOrder;
  page: number;
  limit: number;
}

export interface DiscoveryValidationResult {
  valid: boolean;
  errors: {
    dateRange?: string;
    priceRange?: string;
  };
}

export function createDefaultDiscoveryFilters(
  limit: number = DEFAULT_EXPLORE_LIMIT,
): EventDiscoveryFilters {
  return {
    q: '',
    name: '',
    venue: '',
    category: 'all',
    dateFrom: '',
    dateTo: '',
    minRupees: '',
    maxRupees: '',
    sortBy: 'eventDateTime',
    sortOrder: 'asc',
    page: 1,
    limit,
  };
}

function parseAllowlistedSortBy(value: string | null): EventSortBy {
  if (value && (ALLOWED_SORT_BY as readonly string[]).includes(value)) {
    return value as EventSortBy;
  }
  return 'eventDateTime';
}

function parseSortOrder(value: string | null): SortOrder {
  const normalized = value?.trim().toLowerCase();
  return normalized === 'desc' ? 'desc' : 'asc';
}

function parsePositivePage(value: string | null): number {
  if (!value) {
    return 1;
  }
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) && parsed >= 1 ? parsed : 1;
}

export function parseDiscoverySearchParams(
  searchParams: URLSearchParams,
  defaultLimit: number = DEFAULT_EXPLORE_LIMIT,
): EventDiscoveryFilters {
  return {
    q: searchParams.get('q')?.trim() ?? '',
    name: searchParams.get('name')?.trim() ?? '',
    venue: searchParams.get('venue')?.trim() ?? '',
    category: searchParams.get('category')?.trim() || 'all',
    dateFrom: searchParams.get('dateFrom')?.trim() ?? '',
    dateTo: searchParams.get('dateTo')?.trim() ?? '',
    minRupees: searchParams.get('minRupees')?.trim() ?? '',
    maxRupees: searchParams.get('maxRupees')?.trim() ?? '',
    sortBy: parseAllowlistedSortBy(searchParams.get('sortBy')),
    sortOrder: parseSortOrder(searchParams.get('sortOrder')),
    page: parsePositivePage(searchParams.get('page')),
    limit: defaultLimit,
  };
}

export function buildDiscoverySearchParams(filters: EventDiscoveryFilters): URLSearchParams {
  const params = new URLSearchParams();

  if (filters.q.trim()) params.set('q', filters.q.trim());
  if (filters.name.trim()) params.set('name', filters.name.trim());
  if (filters.venue.trim()) params.set('venue', filters.venue.trim());
  if (filters.category && filters.category !== 'all') params.set('category', filters.category);
  if (filters.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters.dateTo) params.set('dateTo', filters.dateTo);
  if (filters.minRupees.trim()) params.set('minRupees', filters.minRupees.trim());
  if (filters.maxRupees.trim()) params.set('maxRupees', filters.maxRupees.trim());
  if (filters.sortBy !== 'eventDateTime') params.set('sortBy', filters.sortBy);
  if (filters.sortOrder !== 'asc') params.set('sortOrder', filters.sortOrder);
  if (filters.page > 1) params.set('page', String(filters.page));

  return params;
}

export function hasActiveDiscoveryFilters(filters: EventDiscoveryFilters): boolean {
  return Boolean(
    filters.q.trim() ||
    filters.name.trim() ||
    filters.venue.trim() ||
    (filters.category && filters.category !== 'all') ||
    filters.dateFrom ||
    filters.dateTo ||
    filters.minRupees.trim() ||
    filters.maxRupees.trim(),
  );
}

export function validateDiscoveryFilters(
  filters: EventDiscoveryFilters,
): DiscoveryValidationResult {
  const errors: DiscoveryValidationResult['errors'] = {};

  if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
    errors.dateRange = 'Start date cannot be after end date.';
  }

  const hasMin = filters.minRupees.trim().length > 0;
  const hasMax = filters.maxRupees.trim().length > 0;
  const minPaise = hasMin ? rupeesInputToPaiseString(filters.minRupees) : null;
  const maxPaise = hasMax ? rupeesInputToPaiseString(filters.maxRupees) : null;

  if ((hasMin && minPaise === null) || (hasMax && maxPaise === null)) {
    errors.priceRange = 'Please enter a valid non-negative INR price (up to 2 decimal places).';
  } else if (minPaise !== null && maxPaise !== null && BigInt(minPaise) > BigInt(maxPaise)) {
    errors.priceRange = 'Minimum price cannot exceed maximum price.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function toBackendSearchParams(filters: EventDiscoveryFilters): SearchPublishedEventsParams {
  const minPaise = filters.minRupees.trim()
    ? (rupeesInputToPaiseString(filters.minRupees) ?? undefined)
    : undefined;
  const maxPaise = filters.maxRupees.trim()
    ? (rupeesInputToPaiseString(filters.maxRupees) ?? undefined)
    : undefined;

  const dateFromIso = filters.dateFrom
    ? new Date(`${filters.dateFrom}T00:00:00.000+05:30`).toISOString()
    : undefined;
  const dateToIso = filters.dateTo
    ? new Date(`${filters.dateTo}T23:59:59.999+05:30`).toISOString()
    : undefined;

  return {
    q: filters.q.trim() || undefined,
    name: filters.name.trim() || undefined,
    venue: filters.venue.trim() || undefined,
    category: filters.category !== 'all' ? filters.category : undefined,
    dateFrom: dateFromIso,
    dateTo: dateToIso,
    minPrice: minPaise,
    maxPrice: maxPaise,
    sortBy: filters.sortBy,
    sortOrder: filters.sortOrder,
    page: filters.page,
    limit: filters.limit,
  };
}
