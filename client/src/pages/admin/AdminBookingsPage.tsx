import { useState } from 'react';
import { EmptyState, ErrorState } from '../../components/feedback/StateFeedback';
import { Button, ButtonLink } from '../../components/ui/Button';
import { PaginationControls } from '../../components/ui/PaginationControls';
import { useAdminBookings } from '../../hooks/useAdmin';
import type { AdminBookingsQueryParams } from '../../types/admin';
import type { BookingStatus } from '../../types/booking';
import { getApiErrorMessage } from '../../utils/apiError';
import { formatInrFromPaise } from '../../utils/currency';
import { formatEventCardDateTime } from '../../utils/date';

export function AdminBookingsPage() {
  const [draftStatus, setDraftStatus] = useState<string>('');
  const [draftEventId, setDraftEventId] = useState<string>('');
  const [draftDateFrom, setDraftDateFrom] = useState<string>('');
  const [draftDateTo, setDraftDateTo] = useState<string>('');
  const [validationError, setValidationError] = useState<string | null>(null);

  const [appliedQuery, setAppliedQuery] = useState<AdminBookingsQueryParams>({
    page: 1,
    limit: 10,
  });

  const { data, isLoading, isError, error, refetch } = useAdminBookings(appliedQuery);

  const handleApplyFilters = () => {
    setValidationError(null);

    if (draftDateFrom && draftDateTo && draftDateFrom > draftDateTo) {
      setValidationError('From date cannot be after To date.');
      return;
    }

    const trimmedEventId = draftEventId.trim();
    if (
      trimmedEventId &&
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmedEventId)
    ) {
      setValidationError('Event ID must be a valid UUID.');
      return;
    }

    setAppliedQuery({
      page: 1,
      limit: 10,
      status: draftStatus ? (draftStatus as BookingStatus) : undefined,
      eventId: trimmedEventId || undefined,
      dateFrom: draftDateFrom
        ? new Date(`${draftDateFrom}T00:00:00.000+05:30`).toISOString()
        : undefined,
      dateTo: draftDateTo ? new Date(`${draftDateTo}T23:59:59.999+05:30`).toISOString() : undefined,
    });
  };

  const handleClear = () => {
    setDraftStatus('');
    setDraftEventId('');
    setDraftDateFrom('');
    setDraftDateTo('');
    setValidationError(null);
    setAppliedQuery({ page: 1, limit: 10 });
  };

  const bookings = data?.bookings ?? [];

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div>
        <h2 className="font-headline text-headline-md text-light-on-surface">Booking Management</h2>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Audit customer reservations across all events, statuses, and date windows.
        </p>
      </div>

      <div className="p-gutter-md rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm flex flex-col gap-gutter-sm">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="admin-bookings-status"
              className="font-label text-label-sm text-light-on-surface-variant"
            >
              Booking status
            </label>
            <select
              id="admin-bookings-status"
              aria-label="Booking status"
              value={draftStatus}
              onChange={(e) => setDraftStatus(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
            >
              <option value="">All Statuses</option>
              <option value="CONFIRMED">CONFIRMED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="admin-bookings-eventid"
              className="font-label text-label-sm text-light-on-surface-variant"
            >
              Event ID (UUID)
            </label>
            <input
              id="admin-bookings-eventid"
              type="text"
              placeholder="Optional event UUID..."
              value={draftEventId}
              onChange={(e) => setDraftEventId(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-mono text-mono-md"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="admin-bookings-date-from"
              className="font-label text-label-sm text-light-on-surface-variant"
            >
              From date
            </label>
            <input
              id="admin-bookings-date-from"
              type="date"
              value={draftDateFrom}
              onChange={(e) => setDraftDateFrom(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="admin-bookings-date-to"
              className="font-label text-label-sm text-light-on-surface-variant"
            >
              To date
            </label>
            <input
              id="admin-bookings-date-to"
              type="date"
              value={draftDateTo}
              onChange={(e) => setDraftDateTo(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
            />
          </div>
        </div>

        {validationError && (
          <div
            role="alert"
            className="px-gutter-md py-2 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md"
          >
            {validationError}
          </div>
        )}

        <div className="flex flex-wrap justify-end gap-gutter-sm pt-gutter-xs border-t border-light-outline-variant/40">
          <Button variant="outline" size="sm" onClick={handleClear}>
            Clear filters
          </Button>
          <Button variant="primary" size="sm" onClick={handleApplyFilters}>
            Apply filters
          </Button>
        </div>
      </div>

      {isLoading ? (
        <div
          role="status"
          aria-busy="true"
          aria-label="Loading admin bookings"
          className="h-64 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 animate-pulse"
        />
      ) : isError ? (
        <ErrorState
          title="Unable to load bookings"
          description={getApiErrorMessage(error)}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : bookings.length === 0 ? (
        <EmptyState
          title="No bookings found"
          description="No customer bookings match the selected filters."
          actionLabel="Clear filters"
          onAction={handleClear}
        />
      ) : (
        <>
          <div className="flex flex-col gap-gutter-md">
            {bookings.map((booking) => (
              <article
                key={booking.id}
                className="p-gutter-lg rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-gutter-xs">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                        booking.status === 'CONFIRMED'
                          ? 'bg-success text-on-success'
                          : 'bg-light-error-container text-light-on-error-container'
                      }`}
                    >
                      {booking.status}
                    </span>
                    <span className="font-mono text-mono-md text-light-primary tabular-nums">
                      {booking.bookingReference}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {formatEventCardDateTime(booking.createdAt)}
                    </span>
                  </div>
                  <h3 className="font-title text-title-md text-light-on-surface">
                    {booking.event.name}
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    Customer:{' '}
                    <span className="font-medium text-light-on-surface">
                      {booking.customer.name}
                    </span>{' '}
                    (<span>{booking.customer.email}</span>)
                  </p>
                  <p className="font-label text-label-md text-light-on-surface tabular-nums">
                    {booking.ticketCount} ×{' '}
                    {formatInrFromPaise(booking.unitPrice, { freeLabel: false })} · Total{' '}
                    {formatInrFromPaise(booking.totalPrice, { freeLabel: false })}
                  </p>
                </div>

                <div className="flex flex-wrap gap-gutter-sm shrink-0">
                  <ButtonLink
                    to={`/admin/events/${booking.eventId}/bookings`}
                    variant="outline"
                    size="sm"
                  >
                    Event Report
                  </ButtonLink>
                  <ButtonLink to={`/bookings/${booking.id}`} variant="primary" size="sm">
                    View Details
                  </ButtonLink>
                </div>
              </article>
            ))}
          </div>

          {data?.pagination && (
            <PaginationControls
              pagination={data.pagination}
              onPageChange={(nextPage) => setAppliedQuery((prev) => ({ ...prev, page: nextPage }))}
            />
          )}
        </>
      )}
    </div>
  );
}
