import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorState } from '../components/feedback/StateFeedback';
import { PageContainer } from '../components/layout/PageContainer';
import { Button, ButtonLink } from '../components/ui/Button';
import { useEventDetails } from '../hooks/usePublicEvents';
import { getApiErrorMessage, isNotFoundOrInvalidIdError } from '../services/eventsApi';
import type { PublicDiscoveryEvent } from '../types/event';
import { formatInrFromPaise, multiplyPaise } from '../utils/currency';
import { formatEventCardDateTime } from '../utils/date';
import { getEventCoverMedia } from '../utils/eventMedia';

const MAX_TICKETS_PER_BOOKING = 10;

function getEventBookingAvailability(event: PublicDiscoveryEvent) {
  const eventTimestamp = Date.parse(event.eventDateTime);
  const hasStarted = !Number.isNaN(eventTimestamp) && eventTimestamp <= Date.now();
  const isSoldOut = event.availableSeats <= 0;
  const isPublished = event.status === 'PUBLISHED';

  if (!isPublished) {
    return {
      isBookable: false,
      badgeLabel: 'Unavailable',
      badgeClasses: 'bg-light-inverse-surface text-light-inverse-on-surface',
      statusText: 'Unavailable',
      statusTextClass: 'text-light-error',
      unavailableReason: 'This event is currently not open for ticket booking.',
    };
  }

  if (hasStarted) {
    return {
      isBookable: false,
      badgeLabel: 'Event Started',
      badgeClasses: 'bg-light-inverse-surface text-light-inverse-on-surface',
      statusText: 'Event Started',
      statusTextClass: 'text-light-error',
      unavailableReason: 'Booking has closed because this event has already started.',
    };
  }

  if (isSoldOut) {
    return {
      isBookable: false,
      badgeLabel: 'Sold Out',
      badgeClasses: 'bg-light-inverse-surface text-light-inverse-on-surface',
      statusText: 'Sold Out',
      statusTextClass: 'text-light-error',
      unavailableReason: 'All tickets for this event have been booked.',
    };
  }

  if (event.availableSeats <= 20) {
    return {
      isBookable: true,
      badgeLabel: 'Selling Fast',
      badgeClasses: 'bg-accent text-on-accent',
      statusText: `Only ${event.availableSeats} seats left`,
      statusTextClass: 'text-accent',
      unavailableReason: null,
    };
  }

  return {
    isBookable: true,
    badgeLabel: 'Tickets Available',
    badgeClasses: 'bg-light-secondary-container text-light-on-secondary-container',
    statusText: 'Tickets available',
    statusTextClass: 'text-success',
    unavailableReason: null,
  };
}

export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: event, isLoading, isError, error, refetch } = useEventDetails(id);
  const [quantity, setQuantity] = useState(1);

  if (isLoading) {
    return (
      <section className="py-gutter-xl md:py-12 bg-light-surface">
        <PageContainer>
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading event details"
            className="animate-pulse flex flex-col gap-gutter-xl"
          >
            <div className="h-5 w-64 rounded-sm bg-light-surface-container-high" />
            <div className="aspect-[16/7] min-h-[240px] rounded-xl bg-light-surface-container-high" />
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl">
              <div className="lg:col-span-7 flex flex-col gap-gutter-md">
                <div className="h-10 w-3/4 rounded-sm bg-light-surface-container-high" />
                <div className="h-24 rounded-lg bg-light-surface-container" />
                <div className="h-32 rounded-lg bg-light-surface-container" />
              </div>
              <div className="lg:col-span-5 h-72 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60" />
            </div>
          </div>
        </PageContainer>
      </section>
    );
  }

  if (isError && isNotFoundOrInvalidIdError(error)) {
    return (
      <section className="py-section bg-light-surface">
        <PageContainer>
          <div className="max-w-xl mx-auto rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 p-gutter-xl text-center shadow-sm flex flex-col items-center gap-gutter-md">
            <div className="w-14 h-14 rounded-full bg-light-secondary-container text-light-primary flex items-center justify-center">
              <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                event_busy
              </span>
            </div>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface text-balance">
              Event not found
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant text-pretty">
              This event may have ended, been removed, or the link may be invalid.
            </p>
            <ButtonLink to="/events" variant="primary" size="lg">
              Explore live events
            </ButtonLink>
          </div>
        </PageContainer>
      </section>
    );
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

  const coverMedia = getEventCoverMedia(event.category);
  const availability = getEventBookingAvailability(event);
  const maxSelectableQty = Math.max(1, Math.min(MAX_TICKETS_PER_BOOKING, event.availableSeats));
  const clampedQuantity = Math.min(quantity, maxSelectableQty);
  const totalPaise = multiplyPaise(event.ticketPrice, clampedQuantity);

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
          {/* Left Column: Event Information */}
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

            {/* About Event */}
            <section className="flex flex-col gap-gutter-sm pt-gutter-lg border-t border-light-outline-variant/40">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                About this event
              </h2>
              <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty whitespace-pre-line">
                {event.description}
              </p>
            </section>

            {/* Availability & Booking Policy */}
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

          {/* Right Column: Sticky Booking Summary Card */}
          <aside className="lg:col-span-5 lg:sticky lg:top-28">
            <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-lg p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-headline text-headline-sm text-light-on-surface">
                  Select tickets
                </h2>
                <span className={`font-label text-label-md ${availability.statusTextClass}`}>
                  {availability.statusText}
                </span>
              </div>

              {availability.isBookable ? (
                <>
                  <div className="p-gutter-md rounded-lg border-2 border-light-primary bg-light-surface-container-low flex items-center justify-between gap-gutter-md">
                    <div>
                      <p className="font-title text-title-md text-light-on-surface">
                        Standard Admission
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Confirmed seat reservation (max {maxSelectableQty})
                      </p>
                      <p className="font-label text-label-lg text-light-primary mt-1 tabular-nums">
                        {formatInrFromPaise(event.ticketPrice)}
                      </p>
                    </div>
                    <div className="flex items-center gap-gutter-sm">
                      <button
                        type="button"
                        aria-label="Decrease ticket quantity"
                        disabled={clampedQuantity <= 1}
                        onClick={() => setQuantity((prev) => Math.max(1, prev - 1))}
                        className="w-8 h-8 rounded-full border border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-center text-light-on-surface hover:bg-light-surface-container disabled:opacity-45 cursor-pointer"
                      >
                        −
                      </button>
                      <span
                        data-testid="ticket-quantity-value"
                        className="w-6 text-center font-mono text-mono-md tabular-nums"
                      >
                        {clampedQuantity}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase ticket quantity"
                        disabled={clampedQuantity >= maxSelectableQty}
                        onClick={() => setQuantity((prev) => Math.min(maxSelectableQty, prev + 1))}
                        className="w-8 h-8 rounded-full border border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-center text-light-on-surface hover:bg-light-surface-container disabled:opacity-45 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  <div className="pt-gutter-md border-t border-light-outline-variant/50 flex flex-col gap-gutter-xs">
                    <div className="flex items-center justify-between font-body text-body-md text-light-on-surface-variant">
                      <span>
                        {clampedQuantity === 1
                          ? '1 ticket selected'
                          : `${clampedQuantity} tickets selected`}
                      </span>
                      <span className="tabular-nums">
                        {formatInrFromPaise(event.ticketPrice)} each
                      </span>
                    </div>
                    <div className="flex items-center justify-between font-title text-title-lg text-light-on-surface pt-1">
                      <span>Estimated Total</span>
                      <span className="tabular-nums">{formatInrFromPaise(totalPaise)}</span>
                    </div>
                  </div>

                  <ButtonLink
                    to={`/events/${event.id}/book?quantity=${clampedQuantity}`}
                    variant="primary"
                    size="lg"
                    className="w-full py-3.5"
                  >
                    <span>Book Tickets</span>
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      arrow_forward
                    </span>
                  </ButtonLink>
                </>
              ) : (
                <div className="flex flex-col gap-gutter-md">
                  <div className="p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant/60">
                    <p className="font-title text-title-md text-light-on-surface mb-1">
                      Booking Closed
                    </p>
                    <p className="font-body text-body-md text-light-on-surface-variant">
                      {availability.unavailableReason}
                    </p>
                  </div>
                  <Button variant="outline" size="lg" disabled className="w-full py-3.5">
                    Unavailable
                  </Button>
                </div>
              )}
            </div>
          </aside>
        </div>
      </PageContainer>
    </section>
  );
}
