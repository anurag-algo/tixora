import { useParams } from 'react-router-dom';
import { ErrorState } from '../components/feedback/StateFeedback';
import { PageContainer } from '../components/layout/PageContainer';
import { ButtonLink } from '../components/ui/Button';
import { useBookingDetails } from '../hooks/useBookings';
import { getApiErrorMessage, isNotFoundOrInvalidIdError } from '../utils/apiError';
import { formatInrFromPaise } from '../utils/currency';
import { formatEventCardDateTime } from '../utils/date';

export function BookingConfirmationPage() {
  const { id } = useParams<{ id: string }>();
  const { data: booking, isLoading, isError, error, refetch } = useBookingDetails(id);

  if (isLoading) {
    return (
      <section className="py-section bg-light-surface">
        <PageContainer className="max-w-3xl">
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading confirmation"
            className="animate-pulse rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 p-gutter-xl h-80"
          />
        </PageContainer>
      </section>
    );
  }

  if (isError && isNotFoundOrInvalidIdError(error)) {
    return (
      <section className="py-section bg-light-surface">
        <PageContainer>
          <div className="max-w-xl mx-auto rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 p-gutter-xl text-center shadow-sm flex flex-col items-center gap-gutter-md">
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface">
              Booking not found
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant">
              We could not locate this reservation for your account.
            </p>
            <ButtonLink to="/my-bookings" variant="primary" size="lg">
              Go to My Bookings
            </ButtonLink>
          </div>
        </PageContainer>
      </section>
    );
  }

  if (isError || !booking) {
    return (
      <section className="py-section bg-light-surface">
        <PageContainer className="max-w-3xl">
          <ErrorState
            title="Unable to load booking confirmation"
            description={getApiErrorMessage(error)}
            onRetry={() => {
              void refetch();
            }}
          />
        </PageContainer>
      </section>
    );
  }

  return (
    <section className="py-gutter-xl md:py-14 bg-light-surface">
      <PageContainer className="max-w-3xl flex flex-col gap-gutter-xl">
        {/* Confirmation Hero */}
        <div className="text-center flex flex-col items-center gap-gutter-md">
          <div className="w-16 h-16 rounded-full bg-success text-on-success flex items-center justify-center shadow-md">
            <span className="material-symbols-outlined text-[34px]" aria-hidden="true">
              check_circle
            </span>
          </div>
          <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface text-balance">
            Your booking is confirmed!
          </h1>
          <p className="font-body text-body-lg text-light-on-surface-variant max-w-prose text-pretty">
            Seats for{' '}
            <span className="font-medium text-light-on-surface">{booking.event.name}</span> have
            been confirmed directly by the Tixora booking system. No payment was collected in V1.
          </p>
          <div className="inline-flex items-center gap-gutter-sm px-4 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant/60">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Booking Reference
            </span>
            <span className="font-mono text-mono-md text-light-primary tabular-nums">
              {booking.bookingReference}
            </span>
          </div>
        </div>

        {/* Reservation Summary Card */}
        <article className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-lg overflow-hidden">
          <div className="bg-light-primary text-light-on-primary p-gutter-lg md:p-gutter-xl flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md">
            <div>
              <span className="font-label text-label-md text-light-on-primary/80 uppercase tracking-wider">
                Confirmed Reservation
              </span>
              <h2 className="font-headline text-headline-md text-light-on-primary mt-1">
                {booking.event.name}
              </h2>
              <p className="font-body text-body-md text-light-on-primary/85 mt-1 tabular-nums">
                {formatEventCardDateTime(booking.event.eventDateTime)} · {booking.event.venue}
              </p>
            </div>
            <span className="self-start sm:self-center px-3.5 py-1.5 rounded-full bg-light-primary-container text-light-on-primary-container border border-light-on-primary/20 font-label text-label-md tabular-nums">
              {booking.ticketCount === 1 ? '1 Ticket' : `${booking.ticketCount} Tickets`}
            </span>
          </div>

          <div className="p-gutter-lg md:p-gutter-xl grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg">
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">
                Booking Reference
              </p>
              <p className="font-mono text-mono-md text-light-on-surface tabular-nums">
                {booking.bookingReference}
              </p>
            </div>
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">Status</p>
              <p className="font-title text-title-md text-success">{booking.status}</p>
            </div>
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">
                Unit Price Snapshot
              </p>
              <p className="font-title text-title-md text-light-on-surface tabular-nums">
                {formatInrFromPaise(booking.unitPrice, { freeLabel: false })}
              </p>
            </div>
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">
                Total Booking Value
              </p>
              <p className="font-title text-title-md text-light-on-surface tabular-nums">
                {formatInrFromPaise(booking.totalPrice, { freeLabel: false })}
              </p>
            </div>
          </div>

          <div className="px-gutter-lg md:px-gutter-xl py-gutter-md bg-light-surface-container-low border-t border-light-outline-variant/40 flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <ButtonLink to={`/events/${booking.eventId}`} variant="outline" size="md">
                Event Details
              </ButtonLink>
              <ButtonLink to={`/bookings/${booking.id}`} variant="outline" size="md">
                Booking Details
              </ButtonLink>
            </div>

            <ButtonLink to="/my-bookings" variant="primary" size="md">
              View My Bookings
            </ButtonLink>
          </div>
        </article>

        <div className="text-center">
          <ButtonLink to="/events" variant="tertiary" size="md">
            <span>Discover more events</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_forward
            </span>
          </ButtonLink>
        </div>
      </PageContainer>
    </section>
  );
}
