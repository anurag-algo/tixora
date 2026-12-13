export interface EventCategoryMeta {
  id: string;
  label: string;
  icon: string;
  subtitle: string;
  accentTone: 'indigo' | 'coral';
}

export const STITCH_EVENT_CATEGORIES: readonly EventCategoryMeta[] = [
  {
    id: 'Concerts',
    label: 'Concerts',
    icon: 'music_note',
    subtitle: 'Arena tours & indie sets',
    accentTone: 'indigo',
  },
  {
    id: 'Conferences',
    label: 'Conferences',
    icon: 'mic',
    subtitle: 'Product, AI & founder summits',
    accentTone: 'indigo',
  },
  {
    id: 'Sports',
    label: 'Sports',
    icon: 'sports_basketball',
    subtitle: 'Cricket, football & finals',
    accentTone: 'coral',
  },
  {
    id: 'Theatre',
    label: 'Theatre',
    icon: 'theater_comedy',
    subtitle: 'Plays, musicals & standup',
    accentTone: 'indigo',
  },
  {
    id: 'Workshops',
    label: 'Workshops',
    icon: 'palette',
    subtitle: 'Craft & studio sessions',
    accentTone: 'indigo',
  },
  {
    id: 'Festivals',
    label: 'Festivals',
    icon: 'festival',
    subtitle: 'Cultural weekenders',
    accentTone: 'coral',
  },
] as const;

export const INDIAN_CITY_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'all', label: 'All Cities' },
  { value: 'Mumbai', label: 'Mumbai' },
  { value: 'Bengaluru', label: 'Bengaluru' },
  { value: 'New Delhi', label: 'New Delhi' },
  { value: 'Hyderabad', label: 'Hyderabad' },
  { value: 'Pune', label: 'Pune' },
] as const;

export const STITCH_MEDIA = {
  heroSpotlight: {
    url: '/images/hero-spotlight.jpg',
    alt: 'Packed live music arena in India illuminated by deep violet and coral stage spotlights',
  },
  promoBanner: {
    url: '/images/promo-insider.jpg',
    alt: 'Friends smiling at an evening live event entrance under warm architectural lighting',
  },
  byCategory: {
    concerts: {
      url: '/images/event-concert.jpg',
      alt: 'Live Indian concert stage with amber and indigo spotlights',
    },
    folk: {
      url: '/images/event-folk.jpg',
      alt: 'Heritage Rajasthani folk and fusion musicians performing inside a lantern-lit courtyard',
    },
    conferences: {
      url: '/images/event-conference.jpg',
      alt: 'Keynote speaker on an illuminated technology summit auditorium stage',
    },
    theatre: {
      url: '/images/event-theatre.jpg',
      alt: 'Contemporary Indian theatre performance under dramatic warm overhead lighting',
    },
    sports: {
      url: '/images/event-sports.jpg',
      alt: 'Packed Indian night stadium match illuminated by bright floodlights',
    },
    workshops: {
      url: '/images/event-workshop.jpg',
      alt: 'Sunlit studio table with creators collaborating on ceramics and prototypes',
    },
    festivals: {
      url: '/images/event-festival.jpg',
      alt: 'Coastal twilight outdoor music and arts festival main stage with glowing lights',
    },
  },
} as const;

export function getEventCoverMedia(
  category: string,
  eventNameHint = '',
): { url: string; alt: string } {
  const normalizedCategory = category.trim().toLowerCase();
  const normalizedHint = eventNameHint.trim().toLowerCase();

  if (
    normalizedHint.includes('folk') ||
    normalizedHint.includes('jaipur') ||
    normalizedHint.includes('carnatic')
  ) {
    return STITCH_MEDIA.byCategory.folk;
  }
  if (normalizedHint.includes('stadium') || normalizedHint.includes('arijit')) {
    return STITCH_MEDIA.heroSpotlight;
  }

  if (
    normalizedCategory.includes('conference') ||
    normalizedCategory.includes('tech') ||
    normalizedCategory.includes('summit')
  ) {
    return STITCH_MEDIA.byCategory.conferences;
  }
  if (normalizedCategory.includes('sport') || normalizedCategory.includes('cricket')) {
    return STITCH_MEDIA.byCategory.sports;
  }
  if (
    normalizedCategory.includes('theatre') ||
    normalizedCategory.includes('theater') ||
    normalizedCategory.includes('comedy')
  ) {
    return STITCH_MEDIA.byCategory.theatre;
  }
  if (normalizedCategory.includes('workshop') || normalizedCategory.includes('art')) {
    return STITCH_MEDIA.byCategory.workshops;
  }
  if (normalizedCategory.includes('festival')) {
    return STITCH_MEDIA.byCategory.festivals;
  }

  return STITCH_MEDIA.byCategory.concerts;
}
