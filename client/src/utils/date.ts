const DEFAULT_TIME_ZONE = 'Asia/Kolkata';

interface EventDateFormatters {
  dateFormatter: Intl.DateTimeFormat;
  timeFormatter: Intl.DateTimeFormat;
  spotlightFormatter: Intl.DateTimeFormat;
}

const formatterCache = new Map<string, EventDateFormatters>();

function getFormatters(timeZone: string): EventDateFormatters {
  const cached = formatterCache.get(timeZone);
  if (cached) {
    return cached;
  }

  const created: EventDateFormatters = {
    dateFormatter: new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone,
    }),
    timeFormatter: new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone,
    }),
    spotlightFormatter: new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone,
    }),
  };

  formatterCache.set(timeZone, created);
  return created;
}

function parseIsoDate(isoDateTime: string): Date | null {
  const parsed = new Date(isoDateTime);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats an ISO timestamp into Stitch card format (`SAT, DEC 19 · 8:00 PM`).
 */
export function formatEventCardDateTime(
  isoDateTime: string,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  const parsed = parseIsoDate(isoDateTime);
  if (!parsed) {
    return 'Date TBA';
  }

  const { dateFormatter, timeFormatter } = getFormatters(timeZone);
  return `${dateFormatter.format(parsed).toUpperCase()} · ${timeFormatter.format(parsed).toUpperCase()}`;
}

/**
 * Formats an ISO timestamp into compact spotlight format (`Dec 19`).
 */
export function formatEventSpotlightDate(
  isoDateTime: string,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  const parsed = parseIsoDate(isoDateTime);
  if (!parsed) {
    return 'TBA';
  }

  return getFormatters(timeZone).spotlightFormatter.format(parsed);
}
