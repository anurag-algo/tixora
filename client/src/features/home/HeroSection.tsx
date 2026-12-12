import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PageContainer } from '../../components/layout/PageContainer';
import { Button } from '../../components/ui/Button';
import type { PublicDiscoveryEvent } from '../../types/event';
import { formatStartingPrice } from '../../utils/currency';
import { formatEventSpotlightDate } from '../../utils/date';
import { INDIAN_CITY_OPTIONS, STITCH_MEDIA } from '../../utils/eventMedia';

const QUICK_SUGGESTIONS = [
  { label: 'Indie Concerts', category: 'Concerts' },
  { label: 'Tech Summits', category: 'Conferences' },
  { label: 'Weekend Festivals', category: 'Festivals' },
] as const;

export interface HeroSectionProps {
  searchInput: string;
  cityInput: string;
  spotlightEvent: PublicDiscoveryEvent | null;
  onSearchInputChange: (value: string) => void;
  onCityInputChange: (value: string) => void;
  onSubmitSearch: (event: FormEvent<HTMLFormElement>) => void;
  onQuickCategorySelect: (category: string) => void;
}

export function HeroSection({
  searchInput,
  cityInput,
  spotlightEvent,
  onSearchInputChange,
  onCityInputChange,
  onSubmitSearch,
  onQuickCategorySelect,
}: HeroSectionProps) {
  return (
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
              Discover stadium concerts, keynote conferences, championship games, theatre premieres,
              and hands-on workshops across India—booked in seconds.
            </p>

            {/* Hero Search Bar */}
            <form
              id="hero-search-form"
              role="search"
              onSubmit={onSubmitSearch}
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
                  onChange={(e) => onSearchInputChange(e.target.value)}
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
                  onChange={(e) => onCityInputChange(e.target.value)}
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
                  onClick={() => onQuickCategorySelect(item.category)}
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
  );
}
