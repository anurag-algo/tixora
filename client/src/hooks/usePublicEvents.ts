import { useQuery } from '@tanstack/react-query';
import {
  hasActiveDiscoveryFilters,
  toBackendSearchParams,
  type EventDiscoveryFilters,
} from '../features/discovery/eventDiscoveryParams';
import { getEventsService } from '../services/serviceRegistry';
import type {
  EventSortBy,
  PaginatedEventsData,
  PublicDiscoveryEvent,
  SortOrder,
} from '../types/event';

export interface DiscoveryFilterState {
  q: string;
  city: string;
  category: string;
  sortBy: EventSortBy;
  sortOrder: SortOrder;
  page: number;
  limit: number;
}

const EMPTY_PAGINATION = {
  page: 1,
  limit: 6,
  totalItems: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
};

export function hasSearchOrCategoryFilter(
  filters: Pick<DiscoveryFilterState, 'q' | 'city' | 'category'>,
): boolean {
  return (
    filters.q.trim().length > 0 ||
    (filters.city !== '' && filters.city !== 'all') ||
    (filters.category !== '' && filters.category !== 'all')
  );
}

export function useHomepageEvents(filters: DiscoveryFilterState) {
  const filtersApplied = hasSearchOrCategoryFilter(filters);
  const isDefaultSortAndPage =
    !filtersApplied &&
    filters.page === 1 &&
    filters.sortBy === 'eventDateTime' &&
    filters.sortOrder === 'asc';

  const baseCatalogQuery = useQuery<PaginatedEventsData>({
    queryKey: ['events', 'public', 'featured-base', filters.limit],
    queryFn: () =>
      getEventsService().listPublished({
        page: 1,
        limit: filters.limit,
        sortBy: 'eventDateTime',
        sortOrder: 'asc',
      }),
  });

  const filteredCatalogQuery = useQuery<PaginatedEventsData>({
    queryKey: ['events', 'public', 'discovery', filters],
    enabled: !isDefaultSortAndPage,
    queryFn: () => {
      const eventsService = getEventsService();
      if (filtersApplied) {
        return eventsService.searchPublished({
          q: filters.q.trim() || undefined,
          venue: filters.city !== 'all' ? filters.city : undefined,
          category: filters.category !== 'all' ? filters.category : undefined,
          page: filters.page,
          limit: filters.limit,
          sortBy: filters.sortBy,
          sortOrder: filters.sortOrder,
        });
      }

      return eventsService.listPublished({
        page: filters.page,
        limit: filters.limit,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      });
    },
  });

  const activeDiscoveryQuery = isDefaultSortAndPage ? baseCatalogQuery : filteredCatalogQuery;

  return {
    featuredEvents: baseCatalogQuery.data?.events.slice(0, 3) ?? [],
    isFeaturedLoading: baseCatalogQuery.isLoading,
    isFeaturedError: baseCatalogQuery.isError,
    featuredError: baseCatalogQuery.error,
    retryFeatured: baseCatalogQuery.refetch,
    discoveryEvents: activeDiscoveryQuery.data?.events ?? [],
    discoveryPagination: activeDiscoveryQuery.data?.pagination ?? EMPTY_PAGINATION,
    isDiscoveryLoading: activeDiscoveryQuery.isLoading,
    isDiscoveryError: activeDiscoveryQuery.isError,
    discoveryError: activeDiscoveryQuery.error,
    retryDiscovery: activeDiscoveryQuery.refetch,
    filtersApplied,
  };
}

export function useEventDetails(eventId: string | undefined) {
  return useQuery<PublicDiscoveryEvent>({
    queryKey: ['events', 'public', 'detail', eventId],
    enabled: Boolean(eventId),
    queryFn: () => getEventsService().getPublishedById(eventId!),
  });
}

export function useExploreEvents(filters: EventDiscoveryFilters) {
  const filtersApplied = hasActiveDiscoveryFilters(filters);

  const query = useQuery<PaginatedEventsData>({
    queryKey: ['events', 'public', 'explore', filters],
    queryFn: () => {
      const eventsService = getEventsService();
      if (filtersApplied) {
        return eventsService.searchPublished(toBackendSearchParams(filters));
      }

      return eventsService.listPublished({
        page: filters.page,
        limit: filters.limit,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      });
    },
  });

  return {
    events: query.data?.events ?? [],
    pagination: query.data?.pagination ?? {
      page: filters.page,
      limit: filters.limit,
      totalItems: 0,
      totalPages: 0,
      hasNextPage: false,
      hasPreviousPage: false,
    },
    isLoading: query.isLoading,
    isError: query.isError,
    error: query.error,
    refetch: query.refetch,
    filtersApplied,
  };
}
