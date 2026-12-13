import { describe, expect, it } from 'vitest';
import { normalizeOrigin, parseClientOrigins } from '../../src/config/env.js';
import { isTrustedCookieOrigin } from '../../src/middleware/requireTrustedCookieOrigin.js';

describe('production deployment helpers', () => {
  it('normalizes trailing slashes and parses comma-separated CLIENT_ORIGIN values', () => {
    expect(normalizeOrigin('https://tixora.vercel.app/')).toBe('https://tixora.vercel.app');
    expect(
      parseClientOrigins(' https://tixora.vercel.app/ , https://tixora-preview.vercel.app// '),
    ).toEqual(['https://tixora.vercel.app', 'https://tixora-preview.vercel.app']);
  });

  it('enforces trusted Origin or Referer for production cookie auth requests', () => {
    const allowed = ['https://tixora.vercel.app'];

    expect(
      isTrustedCookieOrigin('https://tixora.vercel.app/', undefined, allowed, 'production'),
    ).toBe(true);
    expect(
      isTrustedCookieOrigin(undefined, 'https://tixora.vercel.app/login', allowed, 'production'),
    ).toBe(true);
    expect(isTrustedCookieOrigin('https://evil.example', undefined, allowed, 'production')).toBe(
      false,
    );
    expect(isTrustedCookieOrigin(undefined, 'not-a-valid-url', allowed, 'production')).toBe(false);
    expect(isTrustedCookieOrigin('https://evil.example', undefined, allowed, 'development')).toBe(
      true,
    );
  });
});
