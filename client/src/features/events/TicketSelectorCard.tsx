import { Button, ButtonLink } from '../../components/ui/Button';
import type { PublicDiscoveryEvent } from '../../types/event';
import { formatInrFromPaise, multiplyPaise } from '../../utils/currency';
import { MAX_TICKETS_PER_BOOKING, type EventBookingAvailability } from './eventAvailability';

export interface TicketSelectorCardProps {
  event: PublicDiscoveryEvent;
  availability: EventBookingAvailability;
  quantity: number;
  onQuantityChange: (nextQuantity: number) => void;
}

export function TicketSelectorCard({
  event,
  availability,
  quantity,
  onQuantityChange,
}: TicketSelectorCardProps) {
  const maxSelectableQty = Math.max(1, Math.min(MAX_TICKETS_PER_BOOKING, event.availableSeats));
  const clampedQuantity = Math.min(quantity, maxSelectableQty);
  const totalPaise = multiplyPaise(event.ticketPrice, clampedQuantity);

  return (
    <aside className="lg:col-span-5 lg:sticky lg:top-28">
      <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-lg p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-sm text-light-on-surface">Select tickets</h2>
          <span className={`font-label text-label-md ${availability.statusTextClass}`}>
            {availability.statusText}
          </span>
        </div>

        {availability.isBookable ? (
          <>
            <div className="p-gutter-md rounded-lg border-2 border-light-primary bg-light-surface-container-low flex items-center justify-between gap-gutter-md">
              <div>
                <p className="font-title text-title-md text-light-on-surface">Standard Admission</p>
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
                  onClick={() => onQuantityChange(Math.max(1, clampedQuantity - 1))}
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
                  onClick={() => onQuantityChange(Math.min(maxSelectableQty, clampedQuantity + 1))}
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
                <span className="tabular-nums">{formatInrFromPaise(event.ticketPrice)} each</span>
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
              <p className="font-title text-title-md text-light-on-surface mb-1">Booking Closed</p>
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
  );
}
