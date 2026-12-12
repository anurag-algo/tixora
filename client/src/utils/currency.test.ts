import { describe, expect, it } from 'vitest';
import {
  formatInrFromPaise,
  formatStartingPrice,
  multiplyPaise,
  rupeesInputToPaiseString,
} from './currency';

describe('INR currency formatting utilities', () => {
  it('formats whole rupee amounts from integer paise strings with Indian grouping', () => {
    expect(formatInrFromPaise('249900')).toBe('₹2,499');
    expect(formatInrFromPaise('10000000')).toBe('₹1,00,000');
    expect(formatInrFromPaise('500')).toBe('₹5');
  });

  it('preserves two decimal places when paise remainder is non-zero', () => {
    expect(formatInrFromPaise('19950')).toBe('₹199.50');
    expect(formatInrFromPaise('19905')).toBe('₹199.05');
  });

  it('supports Free label for zero paise and optional raw ₹0 display', () => {
    expect(formatInrFromPaise('0')).toBe('Free');
    expect(formatInrFromPaise('0', { freeLabel: false })).toBe('₹0');
  });

  it('formats card starting price labels cleanly', () => {
    expect(formatStartingPrice('149900')).toBe('From ₹1,499');
    expect(formatStartingPrice('0')).toBe('Free Entry');
  });

  it('rejects malformed or negative paise strings safely', () => {
    expect(formatInrFromPaise('-100')).toBe('₹0');
    expect(formatInrFromPaise('not-a-number')).toBe('₹0');
  });

  it('multiplies BigInt paise strings accurately for ticket quantity previews', () => {
    expect(multiplyPaise('249900', 3)).toBe('749700');
    expect(multiplyPaise('19950', 2)).toBe('39900');
    expect(multiplyPaise('0', 4)).toBe('0');
  });

  it('converts INR rupee filter input strings to integer paise strings safely', () => {
    expect(rupeesInputToPaiseString('500')).toBe('50000');
    expect(rupeesInputToPaiseString('199.50')).toBe('19950');
    expect(rupeesInputToPaiseString('199.5')).toBe('19950');
    expect(rupeesInputToPaiseString('0')).toBe('0');
    expect(rupeesInputToPaiseString('')).toBeNull();
    expect(rupeesInputToPaiseString('-50')).toBeNull();
    expect(rupeesInputToPaiseString('12.345')).toBeNull();
  });
});
