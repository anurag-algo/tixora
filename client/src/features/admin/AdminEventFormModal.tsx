import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import type { z } from 'zod';
import { Button } from '../../components/ui/Button';
import type {
  AdminEventListItem,
  CreateAdminEventPayload,
  UpdateAdminEventPayload,
} from '../../types/admin';
import { getApiErrorMessage } from '../../utils/apiError';
import { rupeesInputToPaiseString } from '../../utils/currency';
import { STITCH_EVENT_CATEGORIES } from '../../utils/eventMedia';
import {
  adminEventEditFormSchema,
  adminEventFormSchema,
  isoToLocalDateTimeInput,
  paiseToRupeesInput,
  type AdminEventEditFormValues,
} from './adminValidation';

const INPUT_CLASS =
  'w-full rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-body text-body-md text-light-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary';

export interface AdminEventFormModalProps {
  isOpen: boolean;
  editingEvent: AdminEventListItem | null;
  isSubmitting: boolean;
  error: unknown;
  onClose: () => void;
  onSubmitCreate: (payload: CreateAdminEventPayload) => Promise<void>;
  onSubmitEdit: (eventId: string, payload: UpdateAdminEventPayload) => Promise<void>;
}

export function AdminEventFormModal({
  isOpen,
  editingEvent,
  isSubmitting,
  error,
  onClose,
  onSubmitCreate,
  onSubmitEdit,
}: AdminEventFormModalProps) {
  const isEditing = Boolean(editingEvent);

  const form = useForm<z.input<typeof adminEventEditFormSchema>, unknown, AdminEventEditFormValues>(
    {
      resolver: zodResolver(isEditing ? adminEventEditFormSchema : adminEventFormSchema),
      defaultValues: editingEvent
        ? {
            code: editingEvent.code,
            name: editingEvent.name,
            description: '',
            venue: editingEvent.venue,
            category: editingEvent.category,
            eventDateTimeLocal: isoToLocalDateTimeInput(editingEvent.eventDateTime),
            priceRupees: paiseToRupeesInput(editingEvent.ticketPrice),
            totalSeats: editingEvent.totalSeats,
          }
        : {
            code: '',
            name: '',
            description: '',
            venue: '',
            category: 'Concerts',
            eventDateTimeLocal: '',
            priceRupees: '',
            totalSeats: 100,
          },
    },
  );

  if (!isOpen) {
    return null;
  }

  const handleSubmit = form.handleSubmit(async (values) => {
    const pricePaise = Number(rupeesInputToPaiseString(values.priceRupees) ?? '0');
    const eventIso = new Date(values.eventDateTimeLocal).toISOString();

    if (editingEvent) {
      const payload: UpdateAdminEventPayload = {
        ...(values.code?.trim() ? { code: values.code.trim().toUpperCase() } : {}),
        name: values.name,
        ...(values.description.trim() ? { description: values.description.trim() } : {}),
        venue: values.venue,
        category: values.category,
        eventDateTime: eventIso,
        ticketPrice: pricePaise,
        totalSeats: values.totalSeats,
      };
      await onSubmitEdit(editingEvent.id, payload);
      return;
    }

    await onSubmitCreate({
      ...(values.code?.trim() ? { code: values.code.trim().toUpperCase() } : {}),
      name: values.name,
      description: values.description,
      venue: values.venue,
      category: values.category,
      eventDateTime: eventIso,
      ticketPrice: pricePaise,
      totalSeats: values.totalSeats,
    });
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 px-gutter-md py-gutter-lg overflow-y-auto"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-event-modal-title"
        className="max-w-2xl w-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-xl p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md my-auto"
      >
        <div className="flex items-center justify-between gap-gutter-md">
          <h2
            id="admin-event-modal-title"
            className="font-headline text-headline-sm text-light-on-surface"
          >
            {isEditing ? 'Edit Event' : 'Create Event'}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-light-outline-variant flex items-center justify-center text-light-on-surface hover:bg-light-surface-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {Boolean(error) && (
          <div
            role="alert"
            className="px-gutter-md py-2.5 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md"
          >
            {getApiErrorMessage(error, 'Unable to save event.')}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-gutter-md">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="admin-event-name"
                className="font-label text-label-md text-light-on-surface"
              >
                Event name
              </label>
              <input
                id="admin-event-name"
                type="text"
                {...form.register('name')}
                className={INPUT_CLASS}
              />
              {form.formState.errors.name && (
                <p className="font-body text-body-sm text-light-error">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="admin-event-code"
                className="font-label text-label-md text-light-on-surface"
              >
                Event code (optional)
              </label>
              <input
                id="admin-event-code"
                type="text"
                placeholder="EVT-2026-MUM"
                {...form.register('code')}
                className={`${INPUT_CLASS} font-mono`}
              />
              {form.formState.errors.code && (
                <p className="font-body text-body-sm text-light-error">
                  {form.formState.errors.code.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="admin-event-description"
              className="font-label text-label-md text-light-on-surface"
            >
              Description {isEditing ? '(leave blank to keep existing)' : ''}
            </label>
            <textarea
              id="admin-event-description"
              rows={3}
              {...form.register('description')}
              className={INPUT_CLASS}
            />
            {form.formState.errors.description && (
              <p className="font-body text-body-sm text-light-error">
                {form.formState.errors.description.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="admin-event-venue"
                className="font-label text-label-md text-light-on-surface"
              >
                Venue
              </label>
              <input
                id="admin-event-venue"
                type="text"
                {...form.register('venue')}
                className={INPUT_CLASS}
              />
              {form.formState.errors.venue && (
                <p className="font-body text-body-sm text-light-error">
                  {form.formState.errors.venue.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="admin-event-category"
                className="font-label text-label-md text-light-on-surface"
              >
                Category
              </label>
              <select
                id="admin-event-category"
                {...form.register('category')}
                className={INPUT_CLASS}
              >
                {STITCH_EVENT_CATEGORIES.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.label}
                  </option>
                ))}
              </select>
              {form.formState.errors.category && (
                <p className="font-body text-body-sm text-light-error">
                  {form.formState.errors.category.message}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="admin-event-datetime"
                className="font-label text-label-md text-light-on-surface"
              >
                Date &amp; time
              </label>
              <input
                id="admin-event-datetime"
                type="datetime-local"
                {...form.register('eventDateTimeLocal')}
                className={INPUT_CLASS}
              />
              {form.formState.errors.eventDateTimeLocal && (
                <p className="font-body text-body-sm text-light-error">
                  {form.formState.errors.eventDateTimeLocal.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="admin-event-price"
                className="font-label text-label-md text-light-on-surface"
              >
                Ticket price (₹)
              </label>
              <input
                id="admin-event-price"
                type="text"
                inputMode="decimal"
                placeholder="1499"
                {...form.register('priceRupees')}
                className={`${INPUT_CLASS} tabular-nums`}
              />
              {form.formState.errors.priceRupees && (
                <p className="font-body text-body-sm text-light-error">
                  {form.formState.errors.priceRupees.message}
                </p>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="admin-event-seats"
                className="font-label text-label-md text-light-on-surface"
              >
                Total seats
              </label>
              <input
                id="admin-event-seats"
                type="number"
                min={1}
                {...form.register('totalSeats', { valueAsNumber: true })}
                className={`${INPUT_CLASS} tabular-nums`}
              />
              {form.formState.errors.totalSeats && (
                <p className="font-body text-body-sm text-light-error">
                  {form.formState.errors.totalSeats.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/40">
            <Button variant="outline" size="md" disabled={isSubmitting} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="md" disabled={isSubmitting}>
              {isSubmitting ? 'Saving...' : 'Save Event'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
