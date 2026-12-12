import { describe, expect, it } from 'vitest';
import indexHtmlRaw from '../../index.html?raw';
import { STITCH_COLORS, STITCH_RADII, STITCH_SPACING, STITCH_TYPOGRAPHY } from './tokens';

describe('Tixora Stitch design tokens and typography', () => {
  it('defines Stitch light palette, accent, surface, typography, spacing, and radius tokens', () => {
    expect(STITCH_COLORS.light.primary).toBe('#2C0091');
    expect(STITCH_COLORS.light.primaryContainer).toBe('#4328A8');
    expect(STITCH_COLORS.accent).toBe('#E11D48');
    expect(STITCH_COLORS.light.surface).toBe('#FDF8FF');
    expect(STITCH_COLORS.light.surfaceContainerLow).toBe('#F7F1FD');
    expect(STITCH_COLORS.light.surfaceContainerLowest).toBe('#FFFFFF');
    expect(STITCH_COLORS.light.onSurface).toBe('#1C1B22');
    expect(STITCH_COLORS.light.onSurfaceVariant).toBe('#484553');
    expect(STITCH_TYPOGRAPHY.fonts.display).toContain('Plus Jakarta Sans');
    expect(STITCH_TYPOGRAPHY.fonts.body).toContain('Be Vietnam Pro');
    expect(STITCH_TYPOGRAPHY.fonts.mono).toContain('JetBrains Mono');
    expect(STITCH_SPACING.section).toBe('64px');
    expect(STITCH_RADII.lg).toBe('20px');
    expect(STITCH_RADII.xl).toBe('28px');
  });

  it('configures Stitch Google Fonts, Material Symbols, and page title in index.html', () => {
    expect(indexHtmlRaw).toContain('Tixora — Every Event. One Ticket Away.');
    expect(indexHtmlRaw).toContain('Plus+Jakarta+Sans');
    expect(indexHtmlRaw).toContain('Be+Vietnam+Pro');
    expect(indexHtmlRaw).toContain('JetBrains+Mono');
    expect(indexHtmlRaw).toContain('Material+Symbols+Outlined');
  });
});
