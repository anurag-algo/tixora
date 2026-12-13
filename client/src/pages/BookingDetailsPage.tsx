import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { ErrorState } from '../components/feedback/StateFeedback';
import { PageContainer } from '../components/layout/PageContainer';
import { Button, ButtonLink } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { isBookingCancellable } from '../features/bookings/bookingEligibility';
import { useBookingDetails, useCancelBooking } from '../hooks/useBookings';
import {
  getApiErrorMessage,
  getApiErrorStatus,
  isNotFoundOrInvalidIdError,
} from '../utils/apiError';
import { formatInrFromPaise } from '../utils/currency';
import { formatEventCardDateTime } from '../utils/date';

export function BookingDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const { data: booking, isLoading, isError, error, refetch } = useBookingDetails(id);
  const cancelBookingMutation = useCancelBooking();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelSuccess, setCancelSuccess] = useState(false);

  if (isLoading) {
    return (
      <section className="py-section bg-light-surface">
        <PageContainer className="max-w-3xl">
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading booking details"
            className="animate-pulse h-80 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60"
          />
        </PageContainer>
      </section>
    );
  }

  if (isError && getApiErrorStatus(error) === 403) {
    return (
      <section className="py-section bg-light-surface">
        <PageContainer>
          <div className="max-w-xl mx-auto rounded-xl bg-light-surface-container-lowest border border-light-error/30 p-gutter-xl text-center shadow-sm flex flex-col items-center gap-gutter-md">
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface">
              Access denied
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant">
              {getApiErrorMessage(error, 'You do not have permission to view this booking.')}
            </p>
            <ButtonLink to="/my-bookings" variant="primary" size="lg">
              Back to My Bookings
            </ButtonLink>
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
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface">
              Booking not found
            </h1>
            <p className="font-body text-body-lg text-light-on-surface-variant">
              This booking does not exist or could not be found.
            </p>
            <ButtonLink to="/my-bookings" variant="primary" size="lg">
              Back to My Bookings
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
            title="Unable to load booking details"
            description={getApiErrorMessage(error)}
            onRetry={() => {
              void refetch();
            }}
          />
        </PageContainer>
      </section>
    );
  }

  const cancellable = isBookingCancellable(booking);

  const handleConfirmCancel = async () => {
    try {
      await cancelBookingMutation.mutateAsync(booking.id);
      setConfirmOpen(false);
      setCancelSuccess(true);
    } catch {
      // Displayed inside dialog
    }
  };

  return (
    <section className="py-gutter-xl md:py-12 bg-light-surface">
      <PageContainer className="max-w-3xl flex flex-col gap-gutter-lg">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <span className="font-label text-label-md text-light-primary uppercase tracking-wider">
              Reservation Details
            </span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface">
              {booking.event.name}
            </h1>
          </div>

          <span
            className={`px-3.5 py-1.5 rounded-full font-label text-label-md ${
              booking.status === 'CONFIRMED'
                ? 'bg-success text-on-success'
                : 'bg-light-error-container text-light-on-error-container'
            }`}
          >
            {booking.status}
          </span>
        </div>

        {cancelSuccess && (
          <div
            role="status"
            className="px-gutter-md py-3 rounded-lg bg-light-secondary-container text-light-on-secondary-container font-label text-label-md"
          >
            Booking cancelled successfully. Your seats have been released back to event inventory.
          </div>
        )}

        <article className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg pb-gutter-lg border-b border-light-outline-variant/40">
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">
                Booking Reference
              </p>
              <p className="font-mono text-mono-md text-light-primary tabular-nums">
                {booking.bookingReference}
              </p>
            </div>
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">Ticket Count</p>
              <p className="font-title text-title-md text-light-on-surface tabular-nums">
                {booking.ticketCount} {booking.ticketCount === 1 ? 'Ticket' : 'Tickets'}
              </p>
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
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">Event Date</p>
              <p className="font-body text-body-md text-light-on-surface tabular-nums">
                {formatEventCardDateTime(booking.event.eventDateTime)}
              </p>
            </div>
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">Venue</p>
              <p className="font-body text-body-md text-light-on-surface">{booking.event.venue}</p>
            </div>
            <div>
              <p className="font-label text-label-md text-light-on-surface-variant">Booked At</p>
              <p className="font-body text-body-md text-light-on-surface tabular-nums">
                {formatEventCardDateTime(booking.createdAt)}
              </p>
            </div>
            {booking.cancelledAt && (
              <div>
                <p className="font-label text-label-md text-light-on-surface-variant">
                  Cancelled At
                </p>
                <p className="font-body text-body-md text-light-error tabular-nums">
                  {formatEventCardDateTime(booking.cancelledAt)}
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-wrap gap-gutter-sm">
              <ButtonLink to="/my-bookings" variant="outline" size="md">
                ← Back to My Bookings
              </ButtonLink>
              <ButtonLink to={`/events/${booking.eventId}`} variant="secondary" size="md">
                View Event
              </ButtonLink>
            </div>

            {cancellable && (
              <Button
                variant="accent"
                size="md"
                onClick={() => {
                  cancelBookingMutation.reset();
                  setConfirmOpen(true);
                }}
              >
                Cancel Booking
              </Button>
            )}
          </div>
        </article>
      </PageContainer>

      <ConfirmDialog
        isOpen={confirmOpen}
        title="Cancel this reservation?"
        description={`Cancelling ${booking.bookingReference} releases ${booking.ticketCount} ticket(s) back to ${booking.event.name}.`}
        confirmLabel="Confirm Cancellation"
        cancelLabel="Keep Booking"
        isConfirming={cancelBookingMutation.isPending}
        errorMessage={
          cancelBookingMutation.error
            ? getApiErrorMessage(cancelBookingMutation.error, 'Unable to cancel booking.')
            : null
        }
        onConfirm={() => {
          void handleConfirmCancel();
        }}
        onClose={() => setConfirmOpen(false)}
      />
    </section>
  );
}
