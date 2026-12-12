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
    url: 'https://lh3.googleusercontent.com/aida/ALJJyrABJmnxlhHY-faIneibInSZ8H4Bq-Blrfz2HXx4CJLhgGr8B8xa6RMDjTMXG0pOYrUnOk2gs_HQCPCHnBPBj9gRzz31vZwF5a2347dIgtcyUSubppPGFL6bF8kDGtI9pv4dnnIukNl4rdw3a1EXgBcsIj80_2MbIEDG5yDVYSR1BQqMR77yWyJVvoKSFgkID-cdDAQ_gh-B6QYK98pAqHuvsFZ08rl6xlTPLK3TrMjgi5RU-zfSbnt7f3z8vw',
    alt: 'Packed live music arena illuminated by deep violet and coral stage spotlights',
  },
  promoBanner: {
    url: 'https://lh3.googleusercontent.com/aida/ALJJyrBm8txpSxENBI8lsBn3-tqX6R5C5qUKVG_IC3ijhjCidB3m5uX_zL9IOITAkaye_k42roUuYBklHbwMBqSPDSBmk_xcHwZ-o7ZWGfq9KWhl22FahO-i9K2yvcZHW26rW1J8GdQpuJb-mkCPkdEm6l-SgG4nAk38Y7igbhntj_t7mxqGmRWnkXgj4vvDhe9z9CpN_ts95jAp29ViY3NsRc9932C23VTUEOKVNpV4sM1ze_hoC0jERjE17cI',
    alt: 'Friends smiling at an evening live event entrance',
  },
  byCategory: {
    concerts: {
      url: 'https://lh3.googleusercontent.com/aida/ALJJyrBvGsecyHa5tae6DZV1hELa3xycW81JP1v_fE9QQjb-MN8OWy4vbPiPOlT9ASlj62blfOjzLF4_ErD6teJloq8HKMk0RNJvBrmmqCBbqhCcAB3upEMZORXe2ahkZ7cu9k6a9wYeiafaDw3p-uJk00R1rAOKZlUx4faQGvHSECin9uAtPLCZ5VfXMOwojoba5PsMi3eF196138clvrbWcW7sV-cOwvVUXmjaI9uEOb0doawLVe11VV8ZvdydAdCj',
      alt: 'Live concert stage with indigo and amber lights',
    },
    conferences: {
      url: 'https://lh3.googleusercontent.com/aida/ALJJyrBD6qrwbl-BCqDhFMimDA-XMlsDf_czHQ02VLlXzUx6iFBv1OsgmcBh1_yTd2kXTUZWpzJNOAGdwBNjhdAkjw-voaEv4yOb-vIxhf4sFT7u7TLDtugpeE75lcmu2cWAWU-AuxTeC-xMUBMSQ2Bq8OBrXWaotc6jYnFbmZvGG7MbyewpH4qjBFTc3AUOSjthZFa2RC92pq9ofDhHhY_nw3YV7DKmNFTheSm46CZpmPpkKwdeyaOsbiB5EqDqZNgV9A',
      alt: 'Keynote speaker on an illuminated auditorium stage',
    },
    theatre: {
      url: 'https://lh3.googleusercontent.com/aida/ALJJyrD-YSHnDq0jrLlKBqOSbNeT9wNTUiLWnVNegIctvtw6HfoqFJD3Xm2Eqa4dvtuqzGv469uGd5btFi6XKxj97m_9w5NPZiCQCebYF3p4yhXQAwsEbk0_kCDQD7hB0v10ofnjek-3qmJscDt27tl9Mfn9mF2voA_8XHBL99hAf_s1CinEcrr4wwr07yQN-IVfavAYUxUbMIakMReW0QT4Ae5V51OBAuVS1H6_l_dw89_UUDJmM62CxP9ReqWLOiv_',
      alt: 'Contemporary theatre performance on a warmly lit stage',
    },
    sports: {
      url: 'https://lh3.googleusercontent.com/aida/ALJJyrAZljMtax-PE8UT_UjArSr5G5wKPqTXP2SRhoYO4Kl1I8OG9yjdELxrHSDSWe3vwL1q47c2ig_EStCgK-Qd_UHYnsGjg1ZtLN18_azhynIWWGMW7CDClAZcxH4vGc_l2bIeel1OQ6-CQlySqr6yS26ETZqpcUlWHs5nWFw3XUM7zyejIq5y9W55TbZvbVQI3P_yExRdznuB8LNO0p7HhuC_usJCoz38Wl-MNvFqKH4WVhrij7CRzJ-oTLVVv5iWuzI',
      alt: 'Packed indoor sports arena under bright overhead spotlights',
    },
    workshops: {
      url: 'https://lh3.googleusercontent.com/aida/ALJJyrB2HPCjfv3cnZRsiKPa4jff0yRaftUd3jy6hjlb1PZEUg_GU5sHOLPktWMkKSQInI9wp8tR8ILSzyA4bEr4qjUQgrQL8jc8m9cw0-ngh7cH4fPcW9wmC2tLiqY0O-pB2oaZYJKbpNdMfj8uWT6AAnbcjq2ti5ed3hHWtFATJxZ4XPNwtN2JmNTNg2Hu_Pg5gMlxO2aMGm3Rs03dACb9Jif6DoMtzuZhs2l37ZD_VcPDFM2p2jXDgVKRmEjmAA28UD7O',
      alt: 'Sunlit studio table with creators crafting stoneware ceramics',
    },
    festivals: {
      url: 'https://lh3.googleusercontent.com/aida/ALJJyrCsZ3OtrNkf-wG7DTxEm9tgCEpFsyyMdh-zBu7V4N19jWDjxSeajVbjowdP0BRCFQKqpb-sAyQzQ5ez5i5Ve__Qs7AiSpyni7pUCEEXfBSfUNfOm3CKXYt8A0tCt6mp7zW6bzAqJePL6W_WerY_MeWLINFwUrDowhGvfQ6FfFp2J-C7-veITHYlp2F1KpsiMePcFNHtvGthhqCqmL_-2M2VYRgGRuBQhlJY7iHPFQm1fWrr6R00gdvQxAZuF_42TMs',
      alt: 'Outdoor twilight music festival main stage with glowing lights',
    },
  },
} as const;

export function getEventCoverMedia(category: string): { url: string; alt: string } {
  const normalized = category.trim().toLowerCase();

  if (
    normalized.includes('conference') ||
    normalized.includes('tech') ||
    normalized.includes('summit')
  ) {
    return STITCH_MEDIA.byCategory.conferences;
  }
  if (normalized.includes('sport') || normalized.includes('cricket')) {
    return STITCH_MEDIA.byCategory.sports;
  }
  if (
    normalized.includes('theatre') ||
    normalized.includes('theater') ||
    normalized.includes('comedy')
  ) {
    return STITCH_MEDIA.byCategory.theatre;
  }
  if (normalized.includes('workshop') || normalized.includes('art')) {
    return STITCH_MEDIA.byCategory.workshops;
  }
  if (normalized.includes('festival')) {
    return STITCH_MEDIA.byCategory.festivals;
  }

  return STITCH_MEDIA.byCategory.concerts;
}
