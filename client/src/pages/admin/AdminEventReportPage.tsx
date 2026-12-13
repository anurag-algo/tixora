import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { EmptyState, ErrorState } from '../../components/feedback/StateFeedback';
import { ButtonLink } from '../../components/ui/Button';
import { PaginationControls } from '../../components/ui/PaginationControls';
import { useAdminEventBookingReport } from '../../hooks/useAdmin';
import type { BookingStatus } from '../../types/booking';
import { getApiErrorMessage, isNotFoundOrInvalidIdError } from '../../utils/apiError';
import { formatInrFromPaise } from '../../utils/currency';
import { formatEventCardDateTime } from '../../utils/date';

export function AdminEventReportPage() {
  const { id } = useParams<{ id: string }>();
  const [statusFilter, setStatusFilter] = useState<BookingStatus | undefined>(undefined);
  const [page, setPage] = useState(1);

  const {
    data: report,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminEventBookingReport(id, {
    page,
    limit: 10,
    status: statusFilter,
  });

  if (isLoading) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading event booking report"
        className="h-64 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 animate-pulse"
      />
    );
  }

  if (isError && isNotFoundOrInvalidIdError(error)) {
    return (
      <EmptyState
        title="Event not found"
        description="The requested event ID is invalid or does not exist."
        actionLabel="Back to Admin Events"
        onAction={() => {
          window.history.back();
        }}
      />
    );
  }

  if (isError || !report) {
    return (
      <ErrorState
        title="Unable to load event booking report"
        description={getApiErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <span className="font-mono text-mono-md text-light-primary">{report.event.code}</span>
          <h2 className="font-headline text-headline-md text-light-on-surface">
            {report.event.name}
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            {formatEventCardDateTime(report.event.eventDateTime)} · {report.event.venue}
          </p>
        </div>

        <ButtonLink to="/admin/events" variant="outline" size="sm">
          ← Back to Events
        </ButtonLink>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <div className="p-gutter-md rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60">
          <p className="font-label text-label-sm text-light-on-surface-variant">
            Available / Total
          </p>
          <p className="font-headline text-headline-sm text-light-on-surface tabular-nums">
            {report.event.availableSeats} / {report.event.totalSeats}
          </p>
        </div>
        <div className="p-gutter-md rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60">
          <p className="font-label text-label-sm text-light-on-surface-variant">
            Confirmed Tickets
          </p>
          <p className="font-headline text-headline-sm text-light-primary tabular-nums">
            {report.summary.confirmedTickets}
          </p>
        </div>
        <div className="p-gutter-md rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60">
          <p className="font-label text-label-sm text-light-on-surface-variant">Filtered Tickets</p>
          <p className="font-headline text-headline-sm text-light-on-surface tabular-nums">
            {report.summary.filteredTicketTotal}
          </p>
        </div>
        <div className="p-gutter-md rounded-xl bg-light-primary text-light-on-primary">
          <p className="font-label text-label-sm text-light-on-primary/80">
            Confirmed Booking Value
          </p>
          <p className="font-headline text-headline-sm text-light-on-primary tabular-nums">
            {formatInrFromPaise(report.summary.confirmedBookingValuePaise, { freeLabel: false })}
          </p>
        </div>
      </div>

      {/* Status filter */}
      <div className="flex items-center justify-between gap-gutter-md">
        <h3 className="font-title text-title-lg text-light-on-surface">
          Customer Bookings ({report.pagination.totalItems})
        </h3>

        <select
          aria-label="Filter report bookings by status"
          value={statusFilter ?? ''}
          onChange={(e) => {
            setStatusFilter(e.target.value ? (e.target.value as BookingStatus) : undefined);
            setPage(1);
          }}
          className="rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-body text-body-md"
        >
          <option value="">All Statuses</option>
          <option value="CONFIRMED">CONFIRMED</option>
          <option value="CANCELLED">CANCELLED</option>
        </select>
      </div>

      {report.bookings.length === 0 ? (
        <EmptyState
          title="No bookings for this filter"
          description="No customer reservations match the selected booking status."
        />
      ) : (
        <>
          <div className="flex flex-col gap-gutter-sm">
            {report.bookings.map((booking) => (
              <article
                key={booking.id}
                className="p-gutter-md rounded-lg bg-light-surface-container-lowest border border-light-outline-variant/60 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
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
                  </div>
                  <p className="font-title text-title-md text-light-on-surface">
                    {booking.customer.name} ·{' '}
                    <span className="font-body text-body-md text-light-on-surface-variant">
                      {booking.customer.email}
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-gutter-md">
                  <span className="font-label text-label-md text-light-on-surface tabular-nums">
                    {booking.ticketCount} ticket(s) ·{' '}
                    {formatInrFromPaise(booking.totalPrice, { freeLabel: false })}
                  </span>
                  <ButtonLink to={`/bookings/${booking.id}`} variant="outline" size="sm">
                    View
                  </ButtonLink>
                </div>
              </article>
            ))}
          </div>

          <PaginationControls pagination={report.pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
