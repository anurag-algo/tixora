import { describe, expect, it } from 'vitest';
import indexHtmlRaw from '../../index.html?raw';
import indexCssRaw from '../index.css?raw';

describe('Tixora Stitch design tokens and typography', () => {
  it('defines Stitch light palette, accent, surface, typography, spacing, and radius tokens in index.css', () => {
    expect(indexCssRaw).toContain('--color-light-primary: #2C0091');
    expect(indexCssRaw).toContain('--color-light-primary-container: #4328A8');
    expect(indexCssRaw).toContain('--color-accent: #E11D48');
    expect(indexCssRaw).toContain('--color-light-surface: #FDF8FF');
    expect(indexCssRaw).toContain('--color-light-surface-container-low: #F7F1FD');
    expect(indexCssRaw).toContain('--color-light-surface-container-lowest: #FFFFFF');
    expect(indexCssRaw).toContain('--color-light-on-surface: #1C1B22');
    expect(indexCssRaw).toContain('--color-light-on-surface-variant: #484553');
    expect(indexCssRaw).toContain('--font-display:');
    expect(indexCssRaw).toContain('Plus Jakarta Sans');
    expect(indexCssRaw).toContain('Be Vietnam Pro');
    expect(indexCssRaw).toContain('JetBrains Mono');
    expect(indexCssRaw).toContain('--spacing-section: 64px');
    expect(indexCssRaw).toContain('--radius-lg: 20px');
    expect(indexCssRaw).toContain('--radius-xl: 28px');
  });

  it('configures Stitch Google Fonts, Material Symbols, and page title in index.html', () => {
    expect(indexHtmlRaw).toContain('Tixora — Every Event. One Ticket Away.');
    expect(indexHtmlRaw).toContain('Plus+Jakarta+Sans');
    expect(indexHtmlRaw).toContain('Be+Vietnam+Pro');
    expect(indexHtmlRaw).toContain('JetBrains+Mono');
    expect(indexHtmlRaw).toContain('Material+Symbols+Outlined');
  });
});
