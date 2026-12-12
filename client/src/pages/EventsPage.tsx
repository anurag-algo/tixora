import { useSearchParams } from 'react-router-dom';
import { EventCard } from '../components/events/EventCard';
import { EmptyState, ErrorState, EventGridSkeleton } from '../components/feedback/StateFeedback';
import { PageContainer } from '../components/layout/PageContainer';
import { Button } from '../components/ui/Button';
import { EventFiltersPanel } from '../features/discovery/EventFiltersPanel';
import { EventSearchBar, type EventSearchBarValues } from '../features/discovery/EventSearchBar';
import {
  buildDiscoverySearchParams,
  createDefaultDiscoveryFilters,
  DEFAULT_EXPLORE_LIMIT,
  parseDiscoverySearchParams,
  type EventDiscoveryFilters,
} from '../features/discovery/eventDiscoveryParams';
import { useExploreEvents } from '../hooks/usePublicEvents';
import { getApiErrorMessage } from '../services/eventsApi';

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = parseDiscoverySearchParams(searchParams, DEFAULT_EXPLORE_LIMIT);

  const { events, pagination, isLoading, isError, error, refetch, filtersApplied } =
    useExploreEvents(filters);

  const commitFilters = (nextFilters: EventDiscoveryFilters) => {
    setSearchParams(buildDiscoverySearchParams(nextFilters));
  };

  const handleSearchSubmit = (values: EventSearchBarValues) => {
    commitFilters({
      ...filters,
      q: values.q.trim(),
      name: values.name.trim(),
      venue: values.venue.trim(),
      page: 1,
    });
  };

  const handleApplyFilters = (nextFilters: EventDiscoveryFilters) => {
    commitFilters(nextFilters);
  };

  const handleClearFilters = () => {
    commitFilters(createDefaultDiscoveryFilters(DEFAULT_EXPLORE_LIMIT));
  };

  const searchBarKey = `${filters.q}|${filters.name}|${filters.venue}`;
  const filtersPanelKey = `${filters.category}|${filters.dateFrom}|${filters.dateTo}|${filters.minRupees}|${filters.maxRupees}|${filters.sortBy}|${filters.sortOrder}`;

  return (
    <>
      <section className="bg-light-surface-container-low border-b border-light-outline-variant/50 py-gutter-xl md:py-12">
        <PageContainer className="flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-md text-light-primary uppercase tracking-wider">
              Live Discovery Catalog
            </span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface text-balance">
              Explore live events
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose">
              Search concerts, conferences, sports, theatre, and workshops across India with live
              seat counts and transparent INR pricing.
            </p>
          </div>

          <EventSearchBar
            key={searchBarKey}
            q={filters.q}
            name={filters.name}
            venue={filters.venue}
            onSubmit={handleSearchSubmit}
          />

          <EventFiltersPanel
            key={filtersPanelKey}
            filters={filters}
            hasActiveFilters={filtersApplied}
            onApply={handleApplyFilters}
            onClear={handleClearFilters}
          />
        </PageContainer>
      </section>

      <section className="bg-light-surface py-gutter-xl md:py-section">
        <PageContainer>
          {!isLoading && !isError && (
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm mb-gutter-lg">
              <p className="font-label text-label-lg text-light-on-surface-variant tabular-nums">
                {pagination.totalItems === 0
                  ? '0 upcoming events found'
                  : `Showing ${events.length} of ${pagination.totalItems} upcoming events`}
              </p>
            </div>
          )}

          {isLoading ? (
            <EventGridSkeleton count={DEFAULT_EXPLORE_LIMIT} />
          ) : isError ? (
            <ErrorState
              title="Unable to load live events"
              description={getApiErrorMessage(error)}
              onRetry={() => {
                void refetch();
              }}
            />
          ) : events.length === 0 ? (
            filtersApplied ? (
              <EmptyState
                title="No matching events found"
                description="No live published events matched your current search or filters. Clear filters to explore all upcoming events."
                actionLabel="Reset filters"
                onAction={handleClearFilters}
              />
            ) : (
              <EmptyState
                title="No upcoming events available"
                description="Check back soon as organizers publish new live experiences."
              />
            )
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                {events.map((eventItem) => (
                  <EventCard key={eventItem.id} event={eventItem} />
                ))}
              </div>

              {pagination.totalPages > 1 && (
                <div className="mt-gutter-xl flex items-center justify-between gap-gutter-md pt-gutter-lg border-t border-light-outline-variant/50">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!pagination.hasPreviousPage}
                    onClick={() =>
                      commitFilters({ ...filters, page: Math.max(1, filters.page - 1) })
                    }
                  >
                    Previous
                  </Button>
                  <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!pagination.hasNextPage}
                    onClick={() => commitFilters({ ...filters, page: filters.page + 1 })}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </PageContainer>
      </section>
    </>
  );
}
