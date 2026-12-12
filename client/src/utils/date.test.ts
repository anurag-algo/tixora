import { describe, expect, it } from 'vitest';
import { formatEventCardDateTime, formatEventSpotlightDate } from './date';

describe('Event date formatting utilities', () => {
  it('formats ISO date-time into uppercase Stitch card header format in IST', () => {
    // 2026-12-19T14:30:00.000Z is 8:00 PM IST (UTC+05:30) on Saturday Dec 19, 2026
    expect(formatEventCardDateTime('2026-12-19T14:30:00.000Z', 'Asia/Kolkata')).toBe(
      'SAT, DEC 19 · 8:00 PM',
    );
  });

  it('formats compact spotlight date labels cleanly', () => {
    expect(formatEventSpotlightDate('2026-12-19T14:30:00.000Z', 'Asia/Kolkata')).toBe('Dec 19');
  });

  it('handles invalid ISO timestamps gracefully without throwing', () => {
    expect(formatEventCardDateTime('invalid-date')).toBe('Date TBA');
    expect(formatEventSpotlightDate('invalid-date')).toBe('TBA');
  });
});
