const DEFAULT_TIME_ZONE = 'Asia/Kolkata';

export function formatEventCardDateTime(
  isoDateTime: string,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  const parsed = new Date(isoDateTime);
  if (Number.isNaN(parsed.getTime())) {
    return 'Date TBA';
  }

  const datePart = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone,
  })
    .format(parsed)
    .toUpperCase();

  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone,
  })
    .format(parsed)
    .toUpperCase();

  return `${datePart} · ${timePart}`;
}

export function formatEventSpotlightDate(
  isoDateTime: string,
  timeZone: string = DEFAULT_TIME_ZONE,
): string {
  const parsed = new Date(isoDateTime);
  if (Number.isNaN(parsed.getTime())) {
    return 'TBA';
  }

  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone,
  }).format(parsed);
}
