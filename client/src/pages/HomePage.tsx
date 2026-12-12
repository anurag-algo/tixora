import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { CategoryCard } from '../components/events/CategoryCard';
import { EventCard } from '../components/events/EventCard';
import { EmptyState, ErrorState, EventGridSkeleton } from '../components/feedback/StateFeedback';
import { PageContainer } from '../components/layout/PageContainer';
import { Button, ButtonLink } from '../components/ui/Button';
import { SAMPLE_INDIAN_EVENTS } from '../data/sampleEvents';
import { useHomepageEvents, type DiscoveryFilterState } from '../hooks/usePublicEvents';
import { getApiErrorMessage } from '../services/eventsApi';
import type { EventSortBy, SortOrder } from '../types/event';
import { formatStartingPrice } from '../utils/currency';
import { formatEventSpotlightDate } from '../utils/date';
import { INDIAN_CITY_OPTIONS, STITCH_EVENT_CATEGORIES, STITCH_MEDIA } from '../utils/eventMedia';

const INITIAL_FILTERS: DiscoveryFilterState = {
  q: '',
  city: 'all',
  category: 'all',
  sortBy: 'eventDateTime',
  sortOrder: 'asc',
  page: 1,
  limit: 6,
};

const QUICK_SUGGESTIONS = [
  { label: 'Indie Concerts', category: 'Concerts' },
  { label: 'Tech Summits', category: 'Conferences' },
  { label: 'Weekend Festivals', category: 'Festivals' },
] as const;

const FILTER_CHIPS = [
  { id: 'all', label: 'All Events' },
  { id: 'Concerts', label: 'Concerts' },
  { id: 'Conferences', label: 'Conferences' },
  { id: 'Sports', label: 'Sports' },
  { id: 'Theatre', label: 'Theatre' },
  { id: 'Workshops', label: 'Workshops' },
  { id: 'Festivals', label: 'Festivals' },
] as const;

const SORT_OPTIONS: readonly {
  value: string;
  label: string;
  sortBy: EventSortBy;
  sortOrder: SortOrder;
}[] = [
  {
    value: 'eventDateTime:asc',
    label: 'Upcoming first',
    sortBy: 'eventDateTime',
    sortOrder: 'asc',
  },
  {
    value: 'ticketPrice:asc',
    label: 'Price: Low to High',
    sortBy: 'ticketPrice',
    sortOrder: 'asc',
  },
  {
    value: 'ticketPrice:desc',
    label: 'Price: High to Low',
    sortBy: 'ticketPrice',
    sortOrder: 'desc',
  },
  { value: 'name:asc', label: 'Name: A–Z', sortBy: 'name', sortOrder: 'asc' },
];

export function HomePage() {
  const [searchInput, setSearchInput] = useState('');
  const [cityInput, setCityInput] = useState('all');
  const [appliedFilters, setAppliedFilters] = useState<DiscoveryFilterState>(INITIAL_FILTERS);
  const [showSamplePreview, setShowSamplePreview] = useState(false);

  const {
    featuredEvents,
    isFeaturedLoading,
    isFeaturedError,
    featuredError,
    retryFeatured,
    discoveryEvents,
    discoveryPagination,
    isDiscoveryLoading,
    isDiscoveryError,
    discoveryError,
    retryDiscovery,
    filtersApplied,
  } = useHomepageEvents(appliedFilters);

  const spotlightEvent = featuredEvents[0] ?? null;

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView?.({ behavior: 'smooth' });
  };

  const handleHeroSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setShowSamplePreview(false);
    setAppliedFilters((prev) => ({
      ...prev,
      q: searchInput,
      city: cityInput,
      page: 1,
    }));
    scrollToSection('trending');
  };

  const handleSelectCategory = (category: string) => {
    setShowSamplePreview(false);
    setAppliedFilters((prev) => ({
      ...prev,
      category: prev.category === category && category !== 'all' ? 'all' : category,
      page: 1,
    }));
    scrollToSection('trending');
  };

  const handleSortChange = (compositeValue: string) => {
    const matched = SORT_OPTIONS.find((option) => option.value === compositeValue);
    if (!matched) {
      return;
    }

    setAppliedFilters((prev) => ({
      ...prev,
      sortBy: matched.sortBy,
      sortOrder: matched.sortOrder,
      page: 1,
    }));
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setCityInput('all');
    setAppliedFilters(INITIAL_FILTERS);
  };

  const activeSortValue = `${appliedFilters.sortBy}:${appliedFilters.sortOrder}`;

  return (
    <>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-light-surface pt-gutter-xl pb-section md:pt-14 md:pb-20">
        <PageContainer>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
            {/* Left Column: Copy & Search */}
            <div className="lg:col-span-7 flex flex-col gap-gutter-lg">
              <div className="inline-flex items-center gap-gutter-sm self-start px-3.5 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container">
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  bolt
                </span>
                <span className="font-label text-label-md">
                  Verified live events · Instant booking confirmation
                </span>
              </div>

              <h1 className="font-display text-display-lg-mobile md:text-display-lg text-light-on-surface text-balance">
                Live events worth remembering. One ticket away.
              </h1>

              <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
                Discover stadium concerts, keynote conferences, championship games, theatre
                premieres, and hands-on workshops across India—booked in seconds.
              </p>

              {/* Hero Search Bar */}
              <form
                id="hero-search-form"
                role="search"
                onSubmit={handleHeroSearchSubmit}
                className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm p-2 sm:pl-5 rounded-lg sm:rounded-full bg-light-surface-container-lowest border border-light-outline-variant shadow-md focus-within:ring-2 focus-within:ring-light-primary"
              >
                <div className="flex items-center flex-1 gap-gutter-sm px-2 sm:px-0 py-1.5 sm:py-0">
                  <span
                    className="material-symbols-outlined text-light-on-surface-variant text-[20px] shrink-0"
                    aria-hidden="true"
                  >
                    search
                  </span>
                  <input
                    id="hero-search-input"
                    type="search"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    aria-label="Search events, artists, or venues"
                    placeholder="Search artists, events, or venues..."
                    className="w-full bg-transparent border-0 focus:outline-none focus:ring-0 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant/70 p-0"
                  />
                </div>

                <div className="hidden sm:block w-px h-7 bg-light-outline-variant/60" />

                <div className="flex items-center gap-gutter-xs px-2 sm:px-2 py-1.5 sm:py-0 border-t sm:border-t-0 border-light-outline-variant/40">
                  <span
                    className="material-symbols-outlined text-light-primary text-[18px] shrink-0"
                    aria-hidden="true"
                  >
                    location_on
                  </span>
                  <label htmlFor="hero-city-select" className="sr-only">
                    City
                  </label>
                  <select
                    id="hero-city-select"
                    value={cityInput}
                    onChange={(e) => setCityInput(e.target.value)}
                    className="bg-transparent border-0 focus:outline-none focus:ring-0 font-label text-label-lg text-light-on-surface py-0 pl-0 pr-6 cursor-pointer"
                  >
                    {INDIAN_CITY_OPTIONS.map((city) => (
                      <option key={city.value} value={city.value}>
                        {city.label}
                      </option>
                    ))}
                  </select>
                </div>

                <Button type="submit" variant="primary" size="lg" className="shrink-0">
                  Find Events
                </Button>
              </form>

              {/* Quick Search Suggestions */}
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <span className="font-body text-body-sm text-light-on-surface-variant mr-1">
                  Popular:
                </span>
                {QUICK_SUGGESTIONS.map((item) => (
                  <button
                    key={item.category}
                    type="button"
                    onClick={() => handleSelectCategory(item.category)}
                    className="px-3 py-1.5 rounded-full bg-light-surface-container-low hover:bg-light-secondary-container text-light-on-surface-variant hover:text-light-on-secondary-container font-label text-label-md transition-colors duration-state-change cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Right Column: Visual Showcase */}
            <div className="lg:col-span-5">
              <div className="relative rounded-xl overflow-hidden shadow-lg border border-light-outline-variant/40 bg-light-surface-container-lowest p-2">
                <div className="relative aspect-[4/3] rounded-lg overflow-hidden">
                  <img
                    src={STITCH_MEDIA.heroSpotlight.url}
                    alt={STITCH_MEDIA.heroSpotlight.alt}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-light-inverse-surface/90 via-light-inverse-surface/20 to-transparent" />

                  {/* Floating Live Event Spotlight Card */}
                  <div className="absolute bottom-4 left-4 right-4 p-4 rounded-md bg-light-surface-container-lowest/95 border border-light-outline-variant/50 shadow-md flex items-center justify-between gap-gutter-md">
                    <div className="min-w-0">
                      <div className="flex items-center gap-gutter-xs mb-1">
                        <span className="inline-block w-2 h-2 rounded-full bg-accent" />
                        <span className="font-label text-label-sm text-on-accent-soft uppercase tracking-wider">
                          {spotlightEvent
                            ? spotlightEvent.availableSeats <= 20
                              ? 'Selling Fast'
                              : 'Featured Pick'
                            : 'Tixora India'}
                        </span>
                      </div>
                      <p className="font-title text-title-md text-light-on-surface truncate">
                        {spotlightEvent ? spotlightEvent.name : 'Live Culture Across India'}
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums truncate">
                        {spotlightEvent
                          ? `${formatEventSpotlightDate(spotlightEvent.eventDateTime)} · ${spotlightEvent.venue}`
                          : 'Mumbai · Bengaluru · New Delhi'}
                      </p>
                    </div>
                    {spotlightEvent ? (
                      <Link
                        to={`/events/${spotlightEvent.id}`}
                        className="shrink-0 px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change"
                      >
                        {formatStartingPrice(spotlightEvent.ticketPrice)}
                      </Link>
                    ) : (
                      <a
                        href="#featured"
                        className="shrink-0 px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors duration-state-change"
                      >
                        Explore
                      </a>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </PageContainer>
      </section>

      {/* Browse by Category Section */}
      <section id="categories" className="bg-light-surface-container-low py-section">
        <PageContainer>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md mb-gutter-xl">
            <div>
              <h2 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface text-balance">
                Browse by category
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                Jump straight into the live experiences you love.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleSelectCategory('all')}
              className="inline-flex items-center gap-1 font-label text-label-lg text-light-primary hover:underline self-start sm:self-auto cursor-pointer"
            >
              <span>View all categories</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-gutter-md items-stretch">
            {STITCH_EVENT_CATEGORIES.map((category) => (
              <CategoryCard
                key={category.id}
                category={category.label}
                icon={category.icon}
                subtitle={category.subtitle}
                accentTone={category.accentTone}
                isActive={appliedFilters.category === category.id}
                onSelect={handleSelectCategory}
              />
            ))}
          </div>
        </PageContainer>
      </section>

      {/* Featured Events Section */}
      <section id="featured" className="bg-light-surface py-section">
        <PageContainer>
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md mb-gutter-xl">
            <div>
              <h2 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface text-balance">
                Featured events
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                Handpicked headliners, premieres, and flagship gatherings.
              </p>
            </div>
            <a
              href="#trending"
              className="inline-flex items-center gap-1 font-label text-label-lg text-light-primary hover:underline self-start sm:self-auto"
            >
              <span>Explore all featured</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </a>
          </div>

          {isFeaturedLoading ? (
            <EventGridSkeleton count={3} />
          ) : isFeaturedError ? (
            <ErrorState
              title="Unable to load featured events"
              description={getApiErrorMessage(featuredError)}
              onRetry={() => {
                void retryFeatured();
              }}
            />
          ) : featuredEvents.length === 0 ? (
            <EmptyState
              title="No upcoming events published yet"
              description="Live events published on Tixora will appear here automatically."
              secondaryAction={
                <Button
                  variant="outline"
                  size="md"
                  onClick={() => setShowSamplePreview((prev) => !prev)}
                >
                  {showSamplePreview ? 'Hide sample Indian lineup' : 'Preview sample Indian lineup'}
                </Button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
              {featuredEvents.map((eventItem) => (
                <EventCard key={eventItem.id} event={eventItem} />
              ))}
            </div>
          )}

          {showSamplePreview && featuredEvents.length === 0 && (
            <div className="mt-gutter-xl pt-gutter-xl border-t border-light-outline-variant/50">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm mb-gutter-lg px-4 py-3 rounded-md bg-light-secondary-container/60 border border-light-outline-variant/60">
                <p className="font-label text-label-md text-light-on-secondary-container">
                  Sample Preview Mode — Illustrative Indian event showcase (isolated from live API
                  inventory)
                </p>
                <Button variant="tertiary" size="sm" onClick={() => setShowSamplePreview(false)}>
                  Close Preview
                </Button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch">
                {SAMPLE_INDIAN_EVENTS.slice(0, 3).map((sampleEvent) => (
                  <EventCard key={sampleEvent.id} event={sampleEvent} isSamplePreview />
                ))}
              </div>
            </div>
          )}
        </PageContainer>
      </section>

      {/* Trending & Upcoming Events Section */}
      <section id="trending" className="bg-light-surface-container-low py-section">
        <PageContainer>
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-lg mb-gutter-xl">
            <div>
              <h2 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface text-balance">
                Trending &amp; upcoming
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                {filtersApplied
                  ? 'Showing live published events matching your search & filters.'
                  : 'Real-time picks gaining momentum across India.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-md">
              {/* Interactive Filter Chips */}
              <div
                id="trending-filters"
                className="flex flex-wrap items-center gap-gutter-sm"
                role="group"
                aria-label="Filter upcoming events by category"
              >
                {FILTER_CHIPS.map((chip) => {
                  const isActive = appliedFilters.category === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleSelectCategory(chip.id)}
                      className={
                        isActive
                          ? 'inline-flex items-center px-gutter-md py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md transition-colors duration-state-change cursor-pointer'
                          : 'inline-flex items-center px-gutter-md py-2 rounded-full bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant font-label text-label-md hover:bg-light-secondary-container hover:text-light-on-secondary-container transition-colors duration-state-change cursor-pointer'
                      }
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              {/* Sort Select */}
              <div className="flex items-center gap-gutter-xs shrink-0">
                <label
                  htmlFor="discovery-sort-select"
                  className="font-label text-label-md text-light-on-surface-variant"
                >
                  Sort
                </label>
                <select
                  id="discovery-sort-select"
                  value={activeSortValue}
                  onChange={(e) => handleSortChange(e.target.value)}
                  className="rounded-full bg-light-surface-container-lowest border border-light-outline-variant px-3.5 py-2 font-label text-label-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary cursor-pointer"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {isDiscoveryLoading ? (
            <EventGridSkeleton count={6} />
          ) : isDiscoveryError ? (
            <ErrorState
              title="Unable to load upcoming events"
              description={getApiErrorMessage(discoveryError)}
              onRetry={() => {
                void retryDiscovery();
              }}
            />
          ) : discoveryEvents.length === 0 ? (
            filtersApplied ? (
              <EmptyState
                title="No matching events found"
                description="No live published events matched your current search or filters. Try broadening your query."
                actionLabel="Reset filters"
                onAction={handleResetFilters}
              />
            ) : (
              <EmptyState
                title="No upcoming events available"
                description="Check back soon as organizers publish new concerts, conferences, and festivals."
              />
            )
          ) : (
            <>
              <div
                id="trending-grid"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-lg items-stretch"
              >
                {discoveryEvents.map((eventItem, index) => (
                  <EventCard
                    key={eventItem.id}
                    event={eventItem}
                    badgeLabel={index === 0 ? 'Trending' : undefined}
                  />
                ))}
              </div>

              {discoveryPagination.totalPages > 1 && (
                <div className="mt-gutter-xl flex items-center justify-between gap-gutter-md pt-gutter-lg border-t border-light-outline-variant/50">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!discoveryPagination.hasPreviousPage}
                    onClick={() =>
                      setAppliedFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))
                    }
                  >
                    Previous
                  </Button>
                  <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
                    Page {discoveryPagination.page} of {discoveryPagination.totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!discoveryPagination.hasNextPage}
                    onClick={() => setAppliedFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
                  >
                    Next
                  </Button>
                </div>
              )}
            </>
          )}
        </PageContainer>
      </section>

      {/* Promotional Section */}
      <section className="bg-light-surface py-section">
        <PageContainer>
          <div className="rounded-xl bg-light-primary text-light-on-primary overflow-hidden shadow-lg">
            <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
              <div className="lg:col-span-7 p-gutter-xl md:p-14 flex flex-col gap-gutter-lg">
                <div className="inline-flex items-center gap-gutter-xs self-start px-3.5 py-1.5 rounded-full bg-light-primary-container text-light-on-primary-container border border-light-on-primary/20">
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    auto_awesome
                  </span>
                  <span className="font-label text-label-md">Tixora Insider</span>
                </div>
                <h2 className="font-display text-display-md-mobile md:text-display-md text-light-on-primary text-balance">
                  Never miss a live event in your city.
                </h2>
                <p className="font-body text-body-lg text-light-on-primary/85 max-w-prose text-pretty">
                  Explore curated weekend concerts, tech summits, theatre premieres, and hands-on
                  workshops across India with real-time seat availability and transparent INR
                  pricing.
                </p>
                <div className="flex flex-wrap items-center gap-gutter-md pt-gutter-xs">
                  <Button
                    variant="accent"
                    size="lg"
                    className="py-3.5"
                    onClick={() => scrollToSection('trending')}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      explore
                    </span>
                    <span>Explore All Events</span>
                  </Button>
                  <ButtonLink to="/register" variant="secondary" size="lg" className="py-3.5">
                    Create Free Account
                  </ButtonLink>
                </div>
              </div>
              <div className="lg:col-span-5 h-full">
                <div className="h-full min-h-[260px] lg:min-h-[380px] relative">
                  <img
                    src={STITCH_MEDIA.promoBanner.url}
                    alt={STITCH_MEDIA.promoBanner.alt}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </PageContainer>
      </section>
    </>
  );
}
