import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorState } from '../components/feedback/StateFeedback';
import { PageContainer } from '../components/layout/PageContainer';
import { EventDetailsSkeleton, EventNotFoundState } from '../features/events/EventDetailsStates';
import { TicketSelectorCard } from '../features/events/TicketSelectorCard';
import {
  getEventBookingAvailability,
  MAX_TICKETS_PER_BOOKING,
} from '../features/events/eventAvailability';
import { useEventDetails } from '../hooks/usePublicEvents';
import { getApiErrorMessage, isNotFoundOrInvalidIdError } from '../services/eventsApi';
import { formatEventCardDateTime } from '../utils/date';
import { getEventCoverMedia } from '../utils/eventMedia';

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading, isError, error, refetch } = useEventDetails(id);
  const [quantity, setQuantity] = useState(1);

  if (isLoading) {
    return <EventDetailsSkeleton />;
  }

  if (isError && isNotFoundOrInvalidIdError(error)) {
    return <EventNotFoundState />;
  }

  if (isError || !event) {
    return (
      <section className="py-section bg-light-surface">
        <PageContainer>
          <ErrorState
            title="Unable to load event details"
            description={getApiErrorMessage(error)}
            onRetry={() => {
              void refetch();
            }}
          />
        </PageContainer>
      </section>
    );
  }

  const coverMedia = getEventCoverMedia(event.category, event.name);
  const availability = getEventBookingAvailability(event);

  return (
    <section className="py-gutter-xl md:py-12 bg-light-surface">
      <PageContainer>
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-md mb-gutter-lg">
          <nav
            aria-label="Breadcrumb"
            className="flex flex-wrap items-center gap-gutter-xs font-label text-label-md text-light-on-surface-variant"
          >
            <Link to="/events" className="hover:text-light-primary transition-colors">
              Explore
            </Link>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              chevron_right
            </span>
            <Link
              to={`/events?category=${encodeURIComponent(event.category)}`}
              className="hover:text-light-primary transition-colors"
            >
              {event.category}
            </Link>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              chevron_right
            </span>
            <span className="text-light-on-surface">{event.name}</span>
          </nav>

          <span className="px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant/60 font-mono text-mono-md text-light-on-surface-variant">
            {event.code}
          </span>
        </div>

        {/* Hero Media Banner */}
        <div className="relative rounded-xl overflow-hidden shadow-md border border-light-outline-variant/50 bg-light-surface-container-lowest p-2 mb-gutter-xl">
          <div className="relative aspect-[16/7] min-h-[240px] rounded-lg overflow-hidden">
            <img src={coverMedia.url} alt={coverMedia.alt} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-light-inverse-surface/85 via-transparent to-transparent" />
            <div className="absolute bottom-5 left-5 right-5 flex flex-wrap items-end justify-between gap-gutter-md">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <span className="px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest text-light-primary font-label text-label-md shadow-sm">
                  {event.category}
                </span>
                <span
                  className={`px-3.5 py-1.5 rounded-full font-label text-label-md shadow-sm ${availability.badgeClasses}`}
                >
                  {availability.badgeLabel}
                </span>
              </div>
              <span className="px-3.5 py-1.5 rounded-full bg-light-surface-container-lowest/95 text-light-on-surface font-label text-label-md shadow-sm tabular-nums">
                {event.availableSeats} of {event.totalSeats} seats available
              </span>
            </div>
          </div>
        </div>

        {/* Main Two-Column Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
          <div className="lg:col-span-7 flex flex-col gap-gutter-xl">
            <div className="flex flex-col gap-gutter-md">
              <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface text-balance">
                {event.name}
              </h1>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md pt-gutter-xs">
                <div className="flex items-start gap-gutter-sm p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant/40">
                  <div className="w-10 h-10 rounded-md bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      calendar_today
                    </span>
                  </div>
                  <div>
                    <p className="font-label text-label-md text-light-on-surface-variant">
                      Date &amp; Time
                    </p>
                    <p className="font-title text-title-md text-light-on-surface tabular-nums">
                      {formatEventCardDateTime(event.eventDateTime)}
                    </p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">IST</p>
                  </div>
                </div>

                <div className="flex items-start gap-gutter-sm p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant/40">
                  <div className="w-10 h-10 rounded-md bg-light-secondary-container text-light-primary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      location_on
                    </span>
                  </div>
                  <div>
                    <p className="font-label text-label-md text-light-on-surface-variant">Venue</p>
                    <p className="font-title text-title-md text-light-on-surface">{event.venue}</p>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {event.category}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <section className="flex flex-col gap-gutter-sm pt-gutter-lg border-t border-light-outline-variant/40">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                About this event
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty whitespace-pre-line">
                {event.description}
              </p>
            </section>

            <section className="p-gutter-lg rounded-lg bg-light-surface-container-low border border-light-outline-variant/40 flex flex-col gap-gutter-sm">
              <div className="flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-light-primary text-[20px]"
                  aria-hidden="true"
                >
                  verified_user
                </span>
                <h2 className="font-title text-title-md text-light-on-surface">
                  Verified Inventory &amp; Booking Terms
                </h2>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">
                Live seat inventory is locked atomically during booking. Ticket prices are fixed in
                INR (₹) with up to {MAX_TICKETS_PER_BOOKING} tickets per reservation, subject to
                remaining capacity ({event.availableSeats} of {event.totalSeats} seats available).
              </p>
            </section>
          </div>

          <TicketSelectorCard
            event={event}
            availability={availability}
            quantity={quantity}
            onQuantityChange={setQuantity}
          />
        </div>
      </PageContainer>
    </section>
  );
}
