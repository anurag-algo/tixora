import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import type { PublicDiscoveryEvent } from '../../types/event';
import { formatInrFromPaise, multiplyPaise } from '../../utils/currency';
import { formatEventCardDateTime } from '../../utils/date';
import { getEventCoverMedia } from '../../utils/eventMedia';

export interface BookingSummarySidebarProps {
  event: PublicDiscoveryEvent;
  quantity: number;
  isSubmitting: boolean;
  formId: string;
}

export function BookingSummarySidebar({
  event,
  quantity,
  isSubmitting,
  formId,
}: BookingSummarySidebarProps) {
  const coverMedia = getEventCoverMedia(event.category);
  const totalPaise = multiplyPaise(event.ticketPrice, quantity);

  return (
    <aside className="lg:col-span-5 lg:sticky lg:top-28">
      <div className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-lg p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg">
        <h2 className="font-headline text-headline-sm text-light-on-surface">Booking summary</h2>

        <div className="flex items-center gap-gutter-md pb-gutter-md border-b border-light-outline-variant/40">
          <img
            src={coverMedia.url}
            alt={coverMedia.alt}
            className="w-20 h-20 rounded-md object-cover shrink-0"
          />
          <div className="min-w-0">
            <p className="font-label text-label-sm text-accent uppercase tabular-nums">
              {formatEventCardDateTime(event.eventDateTime)}
            </p>
            <p className="font-title text-title-md text-light-on-surface truncate">{event.name}</p>
            <p className="font-body text-body-sm text-light-on-surface-variant truncate">
              {event.venue}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-gutter-sm font-body text-body-md">
          <div className="flex items-center justify-between text-light-on-surface">
            <span>{quantity} × Standard Admission</span>
            <span className="tabular-nums">{formatInrFromPaise(event.ticketPrice)}</span>
          </div>
          <div className="flex items-center justify-between text-light-on-surface-variant">
            <span>Confirmation mode</span>
            <span className="text-success font-label text-label-md">System Reserved</span>
          </div>
        </div>

        <div className="pt-gutter-md border-t border-light-outline-variant/50 flex items-center justify-between">
          <span className="font-title text-title-lg text-light-on-surface">
            Total booking value
          </span>
          <span
            data-testid="booking-total-price"
            className="font-headline text-headline-md text-light-primary tabular-nums"
          >
            {formatInrFromPaise(totalPaise, { freeLabel: false })}
          </span>
        </div>

        <Button
          type="submit"
          form={formId}
          variant="primary"
          size="lg"
          disabled={isSubmitting}
          className="w-full py-3.5"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            confirmation_number
          </span>
          <span>{isSubmitting ? 'Confirming reservation...' : 'Confirm Booking'}</span>
        </Button>

        <Link
          to={`/events/${event.id}`}
          className="text-center font-label text-label-md text-light-primary hover:underline"
        >
          ← Back to event details
        </Link>
      </div>
    </aside>
  );
}
