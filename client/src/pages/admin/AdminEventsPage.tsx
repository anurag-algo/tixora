import { useState } from 'react';
import { EmptyState, ErrorState } from '../../components/feedback/StateFeedback';
import { Button, ButtonLink } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { PaginationControls } from '../../components/ui/PaginationControls';
import { AdminEventFormModal } from '../../features/admin/AdminEventFormModal';
import { AdminSeatCapacityModal } from '../../features/admin/AdminSeatCapacityModal';
import { ALLOWED_ADMIN_STATUS_TRANSITIONS } from '../../features/admin/adminValidation';
import { useAdminEventMutations, useAdminEvents } from '../../hooks/useAdmin';
import type {
  AdminEventListItem,
  AdminEventSortBy,
  AdminEventsQueryParams,
  CreateAdminEventPayload,
  UpdateAdminEventPayload,
} from '../../types/admin';
import type { EventStatus, SortOrder } from '../../types/event';
import { getApiErrorMessage } from '../../utils/apiError';
import { formatInrFromPaise } from '../../utils/currency';
import { formatEventCardDateTime } from '../../utils/date';
import { STITCH_EVENT_CATEGORIES } from '../../utils/eventMedia';

const STATUS_BADGE_CLASSES: Record<EventStatus, string> = {
  DRAFT: 'bg-light-surface-container-high text-light-on-surface-variant',
  PUBLISHED: 'bg-success text-on-success',
  CANCELLED: 'bg-light-error-container text-light-on-error-container',
  COMPLETED: 'bg-light-secondary-container text-light-on-secondary-container',
};

const TRANSITION_BUTTON_LABELS: Record<EventStatus, string> = {
  DRAFT: 'Draft',
  PUBLISHED: 'Publish',
  CANCELLED: 'Cancel Event',
  COMPLETED: 'Mark Completed',
};

export function AdminEventsPage() {
  const [queryParams, setQueryParams] = useState<AdminEventsQueryParams>({
    page: 1,
    limit: 10,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<AdminEventListItem | null>(null);
  const [seatTarget, setSeatTarget] = useState<AdminEventListItem | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<AdminEventListItem | null>(null);
  const [statusTransitionTarget, setStatusTransitionTarget] = useState<{
    event: AdminEventListItem;
    nextStatus: EventStatus;
  } | null>(null);

  const { data, isLoading, isError, error, refetch } = useAdminEvents(queryParams);
  const {
    createEventMutation,
    updateEventMutation,
    updateStatusMutation,
    archiveEventMutation,
    addSeatsMutation,
    updateCapacityMutation,
  } = useAdminEventMutations();

  const handleOpenCreate = () => {
    createEventMutation.reset();
    updateEventMutation.reset();
    setEditingEvent(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (event: AdminEventListItem) => {
    createEventMutation.reset();
    updateEventMutation.reset();
    setEditingEvent(event);
    setIsFormOpen(true);
  };

  const handleCreateSubmit = async (payload: CreateAdminEventPayload) => {
    await createEventMutation.mutateAsync(payload);
    setIsFormOpen(false);
    setStatusMessage(`Created event "${payload.name}" as DRAFT.`);
  };

  const handleEditSubmit = async (eventId: string, payload: UpdateAdminEventPayload) => {
    await updateEventMutation.mutateAsync({ eventId, payload });
    setIsFormOpen(false);
    setEditingEvent(null);
    setStatusMessage('Event details updated successfully.');
  };

  const handleStatusChange = async (event: AdminEventListItem, nextStatus: EventStatus) => {
    setActionError(null);
    if (nextStatus === 'PUBLISHED') {
      try {
        await updateStatusMutation.mutateAsync({ eventId: event.id, status: nextStatus });
        setStatusMessage(`Published "${event.name}".`);
      } catch (err) {
        setActionError(getApiErrorMessage(err, 'Failed to publish event.'));
      }
      return;
    }

    updateStatusMutation.reset();
    setStatusTransitionTarget({ event, nextStatus });
  };

  const confirmStatusTransition = async () => {
    if (!statusTransitionTarget) return;
    await updateStatusMutation.mutateAsync({
      eventId: statusTransitionTarget.event.id,
      status: statusTransitionTarget.nextStatus,
    });
    setStatusMessage(
      `Updated "${statusTransitionTarget.event.name}" status to ${statusTransitionTarget.nextStatus}.`,
    );
    setStatusTransitionTarget(null);
  };

  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    await archiveEventMutation.mutateAsync(archiveTarget.id);
    setStatusMessage(`Archived "${archiveTarget.name}".`);
    setArchiveTarget(null);
  };

  const events = data?.events ?? [];
  const modalError = editingEvent ? updateEventMutation.error : createEventMutation.error;
  const seatError = addSeatsMutation.error ?? updateCapacityMutation.error;

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Header & Create CTA */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h2 className="font-headline text-headline-md text-light-on-surface">Event Management</h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Create events, manage lifecycle transitions, adjust seat capacity, and audit archives.
          </p>
        </div>

        <Button variant="primary" size="md" onClick={handleOpenCreate}>
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            add
          </span>
          <span>Create Event</span>
        </Button>
      </div>

      {/* Filters Bar */}
      <div className="p-gutter-md rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="admin-events-status"
            className="font-label text-label-sm text-light-on-surface-variant"
          >
            Status filter
          </label>
          <select
            id="admin-events-status"
            value={queryParams.status ?? ''}
            onChange={(e) =>
              setQueryParams((prev) => ({
                ...prev,
                status: e.target.value ? (e.target.value as EventStatus) : undefined,
                page: 1,
              }))
            }
            className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
          >
            <option value="">All Statuses</option>
            <option value="DRAFT">DRAFT</option>
            <option value="PUBLISHED">PUBLISHED</option>
            <option value="CANCELLED">CANCELLED</option>
            <option value="COMPLETED">COMPLETED</option>
          </select>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="admin-events-category"
            className="font-label text-label-sm text-light-on-surface-variant"
          >
            Category filter
          </label>
          <select
            id="admin-events-category"
            value={queryParams.category ?? ''}
            onChange={(e) =>
              setQueryParams((prev) => ({
                ...prev,
                category: e.target.value || undefined,
                page: 1,
              }))
            }
            className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
          >
            <option value="">All Categories</option>
            {STITCH_EVENT_CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="admin-events-archived"
            className="font-label text-label-sm text-light-on-surface-variant"
          >
            Archive state
          </label>
          <select
            id="admin-events-archived"
            value={
              queryParams.archived === undefined ? 'all' : queryParams.archived ? 'true' : 'false'
            }
            onChange={(e) =>
              setQueryParams((prev) => ({
                ...prev,
                archived: e.target.value === 'all' ? undefined : e.target.value === 'true',
                page: 1,
              }))
            }
            className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
          >
            <option value="all">Active &amp; Archived</option>
            <option value="false">Active Only</option>
            <option value="true">Archived Only</option>
          </select>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="admin-events-sortby"
            className="font-label text-label-sm text-light-on-surface-variant"
          >
            Sort field
          </label>
          <select
            id="admin-events-sortby"
            value={queryParams.sortBy ?? 'createdAt'}
            onChange={(e) =>
              setQueryParams((prev) => ({
                ...prev,
                sortBy: e.target.value as AdminEventSortBy,
                page: 1,
              }))
            }
            className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
          >
            <option value="createdAt">Created Date</option>
            <option value="eventDateTime">Event Date</option>
            <option value="ticketPrice">Ticket Price</option>
            <option value="name">Name</option>
          </select>
        </div>

        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="admin-events-sortorder"
            className="font-label text-label-sm text-light-on-surface-variant"
          >
            Order
          </label>
          <select
            id="admin-events-sortorder"
            value={queryParams.sortOrder ?? 'desc'}
            onChange={(e) =>
              setQueryParams((prev) => ({
                ...prev,
                sortOrder: e.target.value as SortOrder,
                page: 1,
              }))
            }
            className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md"
          >
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="px-gutter-md py-3 rounded-lg bg-success text-on-success font-label text-label-md flex items-center justify-between gap-gutter-md"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="underline text-label-sm cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="px-gutter-md py-3 rounded-lg bg-light-error-container text-light-on-error-container font-label text-label-md"
        >
          {actionError}
        </div>
      )}

      {isLoading ? (
        <div
          role="status"
          aria-busy="true"
          aria-label="Loading admin events"
          className="h-64 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 animate-pulse"
        />
      ) : isError ? (
        <ErrorState
          title="Unable to load events"
          description={getApiErrorMessage(error)}
          onRetry={() => {
            void refetch();
          }}
        />
      ) : events.length === 0 ? (
        <EmptyState
          title="No events match the selected filters"
          description="Try clearing filters or create a new event."
          actionLabel="Create Event"
          onAction={handleOpenCreate}
        />
      ) : (
        <>
          <div className="flex flex-col gap-gutter-md">
            {events.map((evt) => {
              const allowedTransitions = evt.isArchived
                ? []
                : ALLOWED_ADMIN_STATUS_TRANSITIONS[evt.status];
              const canModifySeats =
                !evt.isArchived && evt.status !== 'CANCELLED' && evt.status !== 'COMPLETED';

              return (
                <article
                  key={evt.id}
                  className="p-gutter-lg rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm flex flex-col gap-gutter-md"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${STATUS_BADGE_CLASSES[evt.status]}`}
                        >
                          {evt.status}
                        </span>
                        {evt.isArchived && (
                          <span className="px-2.5 py-0.5 rounded-full bg-light-inverse-surface text-light-inverse-on-surface font-label text-label-sm">
                            ARCHIVED
                          </span>
                        )}
                        <span className="font-mono text-mono-md text-light-on-surface-variant">
                          {evt.code}
                        </span>
                        <span className="font-label text-label-md text-light-primary">
                          {evt.category}
                        </span>
                      </div>
                      <h3 className="font-title text-title-lg text-light-on-surface">{evt.name}</h3>
                      <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
                        {formatEventCardDateTime(evt.eventDateTime)} · {evt.venue} ·{' '}
                        {formatInrFromPaise(evt.ticketPrice, { freeLabel: false })}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-gutter-md px-gutter-md py-gutter-sm rounded-lg bg-light-surface-container-low border border-light-outline-variant/40 text-center shrink-0">
                      <div>
                        <p className="font-label text-label-sm text-light-on-surface-variant">
                          Seats
                        </p>
                        <p className="font-mono text-mono-md text-light-on-surface tabular-nums">
                          {evt.availableSeats}/{evt.totalSeats}
                        </p>
                      </div>
                      <div>
                        <p className="font-label text-label-sm text-light-on-surface-variant">
                          Sold
                        </p>
                        <p className="font-mono text-mono-md text-light-primary tabular-nums">
                          {evt.bookingSummary.confirmedTickets}
                        </p>
                      </div>
                      <div>
                        <p className="font-label text-label-sm text-light-on-surface-variant">
                          Value
                        </p>
                        <p className="font-mono text-mono-md text-light-on-surface tabular-nums">
                          {formatInrFromPaise(evt.bookingSummary.confirmedBookingValuePaise, {
                            freeLabel: false,
                          })}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-gutter-xs pt-gutter-sm border-t border-light-outline-variant/40">
                    {!evt.isArchived && (
                      <Button variant="outline" size="sm" onClick={() => handleOpenEdit(evt)}>
                        Edit
                      </Button>
                    )}

                    {allowedTransitions.map((nextStatus) => (
                      <Button
                        key={nextStatus}
                        variant={nextStatus === 'PUBLISHED' ? 'primary' : 'outline'}
                        size="sm"
                        disabled={updateStatusMutation.isPending}
                        onClick={() => {
                          void handleStatusChange(evt, nextStatus);
                        }}
                      >
                        {TRANSITION_BUTTON_LABELS[nextStatus]}
                      </Button>
                    ))}

                    {canModifySeats && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          addSeatsMutation.reset();
                          updateCapacityMutation.reset();
                          setSeatTarget(evt);
                        }}
                      >
                        Manage Seats
                      </Button>
                    )}

                    <ButtonLink
                      to={`/admin/events/${evt.id}/bookings`}
                      variant="secondary"
                      size="sm"
                    >
                      Booking Report
                    </ButtonLink>

                    {!evt.isArchived && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          archiveEventMutation.reset();
                          setArchiveTarget(evt);
                        }}
                        className="border-light-error/40 text-light-error hover:bg-light-error-container/30"
                      >
                        Archive
                      </Button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {data?.pagination && (
            <PaginationControls
              pagination={data.pagination}
              onPageChange={(nextPage) => setQueryParams((prev) => ({ ...prev, page: nextPage }))}
            />
          )}
        </>
      )}

      {isFormOpen && (
        <AdminEventFormModal
          key={editingEvent?.id ?? 'create'}
          isOpen={isFormOpen}
          editingEvent={editingEvent}
          isSubmitting={createEventMutation.isPending || updateEventMutation.isPending}
          error={modalError}
          onClose={() => {
            setIsFormOpen(false);
            setEditingEvent(null);
          }}
          onSubmitCreate={handleCreateSubmit}
          onSubmitEdit={handleEditSubmit}
        />
      )}

      {seatTarget && (
        <AdminSeatCapacityModal
          key={seatTarget.id}
          event={seatTarget}
          isSubmitting={addSeatsMutation.isPending || updateCapacityMutation.isPending}
          error={seatError}
          onClose={() => setSeatTarget(null)}
          onAddSeats={async (eventId, additionalSeats) => {
            await addSeatsMutation.mutateAsync({ eventId, additionalSeats });
            setSeatTarget(null);
            setStatusMessage(`Added ${additionalSeats} seats.`);
          }}
          onUpdateCapacity={async (eventId, totalSeats) => {
            await updateCapacityMutation.mutateAsync({ eventId, totalSeats });
            setSeatTarget(null);
            setStatusMessage(`Updated total capacity to ${totalSeats}.`);
          }}
        />
      )}

      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        title="Archive this event?"
        description={
          archiveTarget
            ? `Archiving "${archiveTarget.name}" performs a soft deletion. Events with confirmed bookings cannot be archived.`
            : ''
        }
        confirmLabel="Confirm Archive"
        cancelLabel="Cancel"
        isConfirming={archiveEventMutation.isPending}
        errorMessage={
          archiveEventMutation.error
            ? getApiErrorMessage(archiveEventMutation.error, 'Unable to archive event.')
            : null
        }
        onConfirm={() => {
          void handleConfirmArchive().catch(() => {
            // Displayed inside ConfirmDialog
          });
        }}
        onClose={() => setArchiveTarget(null)}
      />

      <ConfirmDialog
        isOpen={Boolean(statusTransitionTarget)}
        title={`Confirm status change to ${statusTransitionTarget?.nextStatus ?? ''}`}
        description={
          statusTransitionTarget
            ? `Change status of "${statusTransitionTarget.event.name}" from ${statusTransitionTarget.event.status} to ${statusTransitionTarget.nextStatus}?`
            : ''
        }
        confirmLabel="Confirm Status Change"
        cancelLabel="Cancel"
        isConfirming={updateStatusMutation.isPending}
        errorMessage={
          updateStatusMutation.error
            ? getApiErrorMessage(updateStatusMutation.error, 'Unable to change status.')
            : null
        }
        onConfirm={() => {
          void confirmStatusTransition().catch(() => {
            // Displayed inside ConfirmDialog
          });
        }}
        onClose={() => setStatusTransitionTarget(null)}
      />
    </div>
  );
}
