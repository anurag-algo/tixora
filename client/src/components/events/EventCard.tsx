import { Link } from 'react-router-dom';
import { LOW_SEATS_THRESHOLD } from '../../features/events/eventAvailability';
import type { PublicDiscoveryEvent } from '../../types/event';
import { formatStartingPrice } from '../../utils/currency';
import { formatEventCardDateTime } from '../../utils/date';
import { getEventCoverMedia } from '../../utils/eventMedia';

export interface EventCardProps {
  event: PublicDiscoveryEvent;
  badgeLabel?: string;
  isSamplePreview?: boolean;
}

function getAvailabilityBadge(
  event: PublicDiscoveryEvent,
  explicitBadge?: string,
  isSamplePreview?: boolean,
): { label: string; className: string } | null {
  if (isSamplePreview) {
    return {
      label: 'Sample Preview',
      className: 'bg-light-inverse-surface text-light-inverse-on-surface',
    };
  }

  if (event.availableSeats <= 0) {
    return {
      label: 'Sold Out',
      className: 'bg-light-inverse-surface text-light-inverse-on-surface',
    };
  }

  if (event.availableSeats <= LOW_SEATS_THRESHOLD) {
    return {
      label: 'Selling Fast',
      className: 'bg-accent text-on-accent',
    };
  }

  if (explicitBadge) {
    return {
      label: explicitBadge,
      className: 'bg-accent text-on-accent',
    };
  }

  return null;
}

export function EventCard({ event, badgeLabel, isSamplePreview = false }: EventCardProps) {
  const coverMedia = getEventCoverMedia(event.category, event.name);
  const statusBadge = getAvailabilityBadge(event, badgeLabel, isSamplePreview);

  return (
    <article className="h-full flex flex-col bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 shadow-sm hover:shadow-lg hover:-translate-y-0.5 transition-all duration-surface-enter ease-surface-enter overflow-hidden">
      <div className="relative aspect-[16/10] bg-light-surface-container-high overflow-hidden">
        <img
          src={coverMedia.url}
          alt={coverMedia.alt}
          loading="lazy"
          className="w-full h-full object-cover"
        />
        <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-light-surface-container-lowest/95 text-light-primary font-label text-label-md shadow-sm">
          {event.category}
        </span>
        {statusBadge && (
          <span
            className={`absolute bottom-3 left-3 px-3 py-1 rounded-full font-label text-label-md shadow-sm ${statusBadge.className}`}
          >
            {statusBadge.label}
          </span>
        )}
      </div>

      <div className="p-gutter-lg flex flex-col gap-gutter-sm flex-1">
        <header className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-accent tabular-nums">
            {formatEventCardDateTime(event.eventDateTime)}
          </span>
          <h3 className="font-title text-title-lg text-light-on-surface line-clamp-2">
            {event.name}
          </h3>
        </header>

        <p className="font-body text-body-md text-light-on-surface-variant line-clamp-1">
          {event.venue}
        </p>

        <div className="pt-gutter-sm mt-auto flex items-center justify-between border-t border-light-outline-variant/40">
          <span className="font-title text-title-md text-light-on-surface tabular-nums">
            {formatStartingPrice(event.ticketPrice)}
          </span>
          {isSamplePreview ? (
            <span className="font-label text-label-md text-light-on-surface-variant">
              Demo Showcase
            </span>
          ) : (
            <Link
              to={`/events/${event.id}`}
              className="font-label text-label-lg text-light-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded-sm"
            >
              Get Tickets →
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
