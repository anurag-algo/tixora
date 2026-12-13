import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { EmptyState, ErrorState } from '../components/feedback/StateFeedback';
import { PageContainer } from '../components/layout/PageContainer';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { PaginationControls } from '../components/ui/PaginationControls';
import { BookingCard } from '../features/bookings/BookingCard';
import {
  isBookingCancellable,
  isPastConfirmedBooking,
} from '../features/bookings/bookingEligibility';
import { useCancelBooking, useMyBookings } from '../hooks/useBookings';
import type { BookingDetails } from '../types/booking';
import { getApiErrorMessage } from '../utils/apiError';

type BookingsTab = 'upcoming' | 'past' | 'cancelled';

export function MyBookingsPage() {
  const [activeTab, setActiveTab] = useState<BookingsTab>('upcoming');
  const [page, setPage] = useState(1);
  const [bookingToCancel, setBookingToCancel] = useState<BookingDetails | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const navigate = useNavigate();

  const statusFilter = activeTab === 'cancelled' ? 'CANCELLED' : 'CONFIRMED';
  const { data, isLoading, isError, error, refetch } = useMyBookings({
    page,
    limit: 10,
    status: statusFilter,
  });

  const cancelBookingMutation = useCancelBooking();

  const allFetched = data?.bookings ?? [];
  const visibleBookings =
    activeTab === 'upcoming'
      ? allFetched.filter(isBookingCancellable)
      : activeTab === 'past'
        ? allFetched.filter(isPastConfirmedBooking)
        : allFetched;

  const handleTabChange = (tab: BookingsTab) => {
    setActiveTab(tab);
    setPage(1);
    setSuccessMessage(null);
  };

  const handleConfirmCancel = async () => {
    if (!bookingToCancel) {
      return;
    }

    try {
      const updated = await cancelBookingMutation.mutateAsync(bookingToCancel.id);
      setSuccessMessage(
        `Booking ${updated.bookingReference} was cancelled and ${updated.ticketCount} seat(s) were released.`,
      );
      setBookingToCancel(null);
    } catch {
      // Displayed inside ConfirmDialog
    }
  };

  const tabButtonClasses = (tab: BookingsTab) =>
    activeTab === tab
      ? 'px-gutter-md py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md transition-colors cursor-pointer'
      : 'px-gutter-md py-2 rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant font-label text-label-md hover:bg-light-surface-container-low transition-colors cursor-pointer';

  return (
    <section className="py-gutter-xl md:py-12 bg-light-surface">
      <PageContainer className="max-w-5xl flex flex-col gap-gutter-xl">
        {/* Page Header & Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
          <div>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-light-on-surface">
              My bookings
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant mt-1">
              Review your confirmed reservations, past events, and cancellations.
            </p>
          </div>

          <div
            className="flex flex-wrap items-center gap-gutter-sm"
            role="tablist"
            aria-label="Booking views"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'upcoming'}
              onClick={() => handleTabChange('upcoming')}
              className={tabButtonClasses('upcoming')}
            >
              Upcoming
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'past'}
              onClick={() => handleTabChange('past')}
              className={tabButtonClasses('past')}
            >
              Past
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'cancelled'}
              onClick={() => handleTabChange('cancelled')}
              className={tabButtonClasses('cancelled')}
            >
              Cancelled
            </button>
          </div>
        </div>

        {successMessage && (
          <div
            role="status"
            className="px-gutter-md py-3 rounded-lg bg-success text-on-success font-label text-label-md flex items-center justify-between gap-gutter-md shadow-sm"
          >
            <span>{successMessage}</span>
            <button
              type="button"
              aria-label="Dismiss message"
              onClick={() => setSuccessMessage(null)}
              className="underline text-label-sm cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {isLoading ? (
          <div
            role="status"
            aria-busy="true"
            aria-label="Loading bookings"
            className="flex flex-col gap-gutter-md"
          >
            {[0, 1].map((idx) => (
              <div
                key={idx}
                className="h-36 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 animate-pulse"
              />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            title="Unable to load your bookings"
            description={getApiErrorMessage(error)}
            onRetry={() => {
              void refetch();
            }}
          />
        ) : visibleBookings.length === 0 ? (
          <EmptyState
            title={
              activeTab === 'upcoming'
                ? 'No upcoming bookings'
                : activeTab === 'past'
                  ? 'No past bookings'
                  : 'No cancelled bookings'
            }
            description={
              activeTab === 'upcoming'
                ? 'You have no upcoming reservations right now. Explore live events across India.'
                : 'No bookings matched this view.'
            }
            actionLabel="Explore Events"
            onAction={() => {
              void navigate('/events');
            }}
          />
        ) : (
          <>
            <div className="flex flex-col gap-gutter-lg">
              {visibleBookings.map((booking) => (
                <BookingCard
                  key={booking.id}
                  booking={booking}
                  onRequestCancel={(target) => {
                    cancelBookingMutation.reset();
                    setBookingToCancel(target);
                  }}
                />
              ))}
            </div>

            {data?.pagination && (
              <PaginationControls pagination={data.pagination} onPageChange={setPage} />
            )}
          </>
        )}
      </PageContainer>

      <ConfirmDialog
        isOpen={Boolean(bookingToCancel)}
        title="Cancel this reservation?"
        description={
          bookingToCancel
            ? `Cancelling ${bookingToCancel.bookingReference} (${bookingToCancel.ticketCount} ticket(s) for ${bookingToCancel.event.name}) cannot be undone and immediately releases your seats.`
            : ''
        }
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
        onClose={() => setBookingToCancel(null)}
      />
    </section>
  );
}
