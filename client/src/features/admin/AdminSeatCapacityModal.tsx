import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import type { AdminEventListItem } from '../../types/admin';
import { getApiErrorMessage } from '../../utils/apiError';
import { addEventSeatsFormSchema, updateEventCapacityFormSchema } from './adminValidation';

export interface AdminSeatCapacityModalProps {
  event: AdminEventListItem | null;
  isSubmitting: boolean;
  error: unknown;
  onClose: () => void;
  onAddSeats: (eventId: string, additionalSeats: number) => Promise<void>;
  onUpdateCapacity: (eventId: string, totalSeats: number) => Promise<void>;
}

export function AdminSeatCapacityModal({
  event,
  isSubmitting,
  error,
  onClose,
  onAddSeats,
  onUpdateCapacity,
}: AdminSeatCapacityModalProps) {
  const [additionalInput, setAdditionalInput] = useState('25');
  const [capacityInput, setCapacityInput] = useState(() => String(event?.totalSeats ?? 100));
  const [localError, setLocalError] = useState<string | null>(null);

  if (!event) {
    return null;
  }

  const handleAddSubmit = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    setLocalError(null);
    const parsed = addEventSeatsFormSchema.safeParse({ additionalSeats: additionalInput });
    if (!parsed.success) {
      setLocalError(parsed.error.issues[0]?.message ?? 'Invalid seat increment');
      return;
    }
    await onAddSeats(event.id, parsed.data.additionalSeats);
  };

  const handleCapacitySubmit = async (formEvent: FormEvent<HTMLFormElement>) => {
    formEvent.preventDefault();
    setLocalError(null);
    const parsed = updateEventCapacityFormSchema.safeParse({ totalSeats: capacityInput });
    if (!parsed.success) {
      setLocalError(parsed.error.issues[0]?.message ?? 'Invalid capacity');
      return;
    }
    await onUpdateCapacity(event.id, parsed.data.totalSeats);
  };

  const displayedError =
    localError ?? (error ? getApiErrorMessage(error, 'Seat capacity update failed.') : null);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-light-scrim/50 px-gutter-md"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="seat-modal-title"
        className="max-w-lg w-full rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-xl p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between gap-gutter-md">
          <div>
            <h2
              id="seat-modal-title"
              className="font-headline text-headline-sm text-light-on-surface"
            >
              Manage Seat Inventory
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">{event.name}</p>
          </div>
          <button
            type="button"
            aria-label="Close seat modal"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-light-outline-variant flex items-center justify-center text-light-on-surface hover:bg-light-surface-container cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant/40 grid grid-cols-3 gap-gutter-sm text-center">
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant">Total</p>
            <p className="font-title text-title-md text-light-on-surface tabular-nums">
              {event.totalSeats}
            </p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant">Available</p>
            <p className="font-title text-title-md text-success tabular-nums">
              {event.availableSeats}
            </p>
          </div>
          <div>
            <p className="font-label text-label-sm text-light-on-surface-variant">Confirmed</p>
            <p className="font-title text-title-md text-light-primary tabular-nums">
              {event.bookingSummary.confirmedTickets}
            </p>
          </div>
        </div>

        {displayedError && (
          <div
            role="alert"
            className="px-gutter-md py-2.5 rounded-md bg-light-error-container text-light-on-error-container font-label text-label-md"
          >
            {displayedError}
          </div>
        )}

        <form
          onSubmit={(e) => {
            void handleAddSubmit(e);
          }}
          className="flex items-end gap-gutter-sm"
        >
          <div className="flex-1 flex flex-col gap-gutter-xs">
            <label
              htmlFor="additional-seats-input"
              className="font-label text-label-md text-light-on-surface"
            >
              Additional seats to add
            </label>
            <input
              id="additional-seats-input"
              type="number"
              min={1}
              value={additionalInput}
              onChange={(e) => setAdditionalInput(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-mono text-mono-md text-light-on-surface tabular-nums"
            />
          </div>
          <Button type="submit" variant="primary" size="md" disabled={isSubmitting}>
            Add Seats
          </Button>
        </form>

        <form
          onSubmit={(e) => {
            void handleCapacitySubmit(e);
          }}
          className="flex items-end gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant/40"
        >
          <div className="flex-1 flex flex-col gap-gutter-xs">
            <label
              htmlFor="total-capacity-input"
              className="font-label text-label-md text-light-on-surface"
            >
              Set exact total capacity
            </label>
            <input
              id="total-capacity-input"
              type="number"
              min={1}
              value={capacityInput}
              onChange={(e) => setCapacityInput(e.target.value)}
              className="rounded-md border border-light-outline-variant bg-light-surface px-3 py-2 font-mono text-mono-md text-light-on-surface tabular-nums"
            />
          </div>
          <Button type="submit" variant="outline" size="md" disabled={isSubmitting}>
            Update Capacity
          </Button>
        </form>
      </div>
    </div>
  );
}
