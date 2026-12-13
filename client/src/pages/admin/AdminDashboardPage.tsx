import { ErrorState } from '../../components/feedback/StateFeedback';
import { ButtonLink } from '../../components/ui/Button';
import { useAdminDashboard } from '../../hooks/useAdmin';
import { getApiErrorMessage } from '../../utils/apiError';
import { formatInrFromPaise } from '../../utils/currency';

export function AdminDashboardPage() {
  const { data: metrics, isLoading, isError, error, refetch } = useAdminDashboard();

  if (isLoading) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading admin dashboard"
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-gutter-md animate-pulse"
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-32 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60"
          />
        ))}
      </div>
    );
  }

  if (isError || !metrics) {
    return (
      <ErrorState
        title="Unable to load admin metrics"
        description={getApiErrorMessage(error)}
        onRetry={() => {
          void refetch();
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
        <article className="p-gutter-lg rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Total Events
          </span>
          <p className="font-display text-display-md-mobile text-light-on-surface tabular-nums">
            {metrics.events.total}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {metrics.events.active} active · {metrics.events.archived} archived
          </p>
        </article>

        <article className="p-gutter-lg rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Bookings Summary
          </span>
          <p className="font-display text-display-md-mobile text-light-on-surface tabular-nums">
            {metrics.bookings.total}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {metrics.bookings.confirmed} confirmed · {metrics.bookings.cancelled} cancelled
          </p>
        </article>

        <article className="p-gutter-lg rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Tickets Sold
          </span>
          <p className="font-display text-display-md-mobile text-light-primary tabular-nums">
            {metrics.tickets.totalSold}
          </p>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Confirmed ticket reservations
          </p>
        </article>

        <article className="p-gutter-lg rounded-xl bg-light-primary text-light-on-primary shadow-md flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-primary/80">
            Confirmed Booking Value
          </span>
          <p className="font-display text-display-md-mobile text-light-on-primary tabular-nums">
            {formatInrFromPaise(metrics.bookingValue.totalPaise, { freeLabel: false })}
          </p>
          <p className="font-body text-body-sm text-light-on-primary/80">
            Snapshot total · V1 payments disabled (not collected revenue)
          </p>
        </article>
      </div>

      {/* Events by Status */}
      <section className="p-gutter-lg md:p-gutter-xl rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Events by Status
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Lifecycle breakdown across all events including drafts and cancelled listings.
            </p>
          </div>
          <div className="flex flex-wrap gap-gutter-sm">
            <ButtonLink to="/admin/events" variant="primary" size="sm">
              Manage Events
            </ButtonLink>
            <ButtonLink to="/admin/bookings" variant="outline" size="sm">
              Inspect All Bookings
            </ButtonLink>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-md">
          {(['DRAFT', 'PUBLISHED', 'CANCELLED', 'COMPLETED'] as const).map((statusKey) => (
            <div
              key={statusKey}
              className="p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant/40 flex flex-col gap-gutter-xs"
            >
              <span className="font-label text-label-sm text-light-on-surface-variant">
                {statusKey}
              </span>
              <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                {metrics.events.byStatus[statusKey]}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
