export const STITCH_COLORS = {
  accent: '#E11D48',
  onAccent: '#FFFFFF',
  accentSoft: '#FFE4E6',
  onAccentSoft: '#881337',
  success: '#047857',
  onSuccess: '#FFFFFF',
  warning: '#B45309',
  onWarning: '#FFFFFF',
  light: {
    primary: '#2C0091',
    onPrimary: '#FFFFFF',
    primaryContainer: '#4328A8',
    onPrimaryContainer: '#FFFFFF',
    secondary: '#605888',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#E6DEFF',
    onSecondaryContainer: '#312A57',
    error: '#BA1A1A',
    onError: '#FFFFFF',
    errorContainer: '#FFDAD6',
    onErrorContainer: '#93000A',
    background: '#FDF8FF',
    onBackground: '#1C1B22',
    surface: '#FDF8FF',
    surfaceContainerLowest: '#FFFFFF',
    surfaceContainerLow: '#F7F1FD',
    surfaceContainer: '#F1ECF7',
    surfaceContainerHigh: '#EBE6F1',
    surfaceContainerHighest: '#E6E0EC',
    onSurface: '#1C1B22',
    onSurfaceVariant: '#484553',
    outline: '#797585',
    outlineVariant: '#C9C4D5',
    inverseSurface: '#312F38',
    inverseOnSurface: '#F4EFFA',
  },
} as const;

export const STITCH_TYPOGRAPHY = {
  fonts: {
    display: "'Plus Jakarta Sans', sans-serif",
    headline: "'Plus Jakarta Sans', sans-serif",
    title: "'Plus Jakarta Sans', sans-serif",
    body: "'Be Vietnam Pro', sans-serif",
    label: "'Plus Jakarta Sans', sans-serif",
    mono: "'JetBrains Mono', monospace",
  },
} as const;

export const STITCH_SPACING = {
  gutterXs: '4px',
  gutterSm: '8px',
  gutterMd: '16px',
  gutterLg: '24px',
  gutterXl: '32px',
  section: '64px',
  pageMargin: '24px',
} as const;

export const STITCH_RADII = {
  sm: '6px',
  default: '10px',
  md: '14px',
  lg: '20px',
  xl: '28px',
  full: '9999px',
} as const;
