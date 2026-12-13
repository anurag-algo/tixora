import { Button, ButtonLink } from '../../components/ui/Button';
import type { BookingDetails } from '../../types/booking';
import { formatInrFromPaise } from '../../utils/currency';
import { formatEventCardDateTime } from '../../utils/date';
import { getEventCoverMedia } from '../../utils/eventMedia';
import { isBookingCancellable, isPastConfirmedBooking } from './bookingEligibility';

export interface BookingCardProps {
  booking: BookingDetails;
  onRequestCancel?: (booking: BookingDetails) => void;
}

export function BookingCard({ booking, onRequestCancel }: BookingCardProps) {
  const coverMedia = getEventCoverMedia(booking.event.category);
  const cancellable = isBookingCancellable(booking);
  const isPast = isPastConfirmedBooking(booking);

  const badgeConfig =
    booking.status === 'CANCELLED'
      ? { label: 'Cancelled', classes: 'bg-light-error-container text-light-on-error-container' }
      : isPast
        ? {
            label: 'Past Event',
            classes: 'bg-light-surface-container-high text-light-on-surface-variant',
          }
        : { label: 'Confirmed', classes: 'bg-success text-on-success' };

  return (
    <article className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm p-gutter-lg flex flex-col md:flex-row items-stretch md:items-center justify-between gap-gutter-lg">
      <div className="flex flex-col sm:flex-row items-start sm:items-center gap-gutter-lg">
        <img
          src={coverMedia.url}
          alt={coverMedia.alt}
          loading="lazy"
          className="w-full sm:w-36 h-28 rounded-md object-cover shrink-0"
        />
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${badgeConfig.classes}`}
            >
              {badgeConfig.label}
            </span>
            <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
              {booking.bookingReference}
            </span>
          </div>
          <h2 className="font-title text-title-lg text-light-on-surface">{booking.event.name}</h2>
          <p className="font-body text-body-md text-light-on-surface-variant tabular-nums">
            {formatEventCardDateTime(booking.event.eventDateTime)} · {booking.event.venue}
          </p>
          <p className="font-label text-label-md text-light-primary tabular-nums">
            {booking.ticketCount} × {formatInrFromPaise(booking.unitPrice, { freeLabel: false })} ·
            Total {formatInrFromPaise(booking.totalPrice, { freeLabel: false })}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap sm:flex-nowrap md:flex-col items-stretch gap-gutter-sm shrink-0">
        <ButtonLink to={`/bookings/${booking.id}`} variant="primary" size="sm">
          Booking Details
        </ButtonLink>
        <ButtonLink to={`/events/${booking.eventId}`} variant="outline" size="sm">
          Event Details
        </ButtonLink>
        {cancellable && onRequestCancel && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => onRequestCancel(booking)}
            className="border-light-error/40 text-light-error hover:bg-light-error-container/40"
          >
            Cancel Booking
          </Button>
        )}
      </div>
    </article>
  );
}
