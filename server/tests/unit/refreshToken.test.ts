import { describe, expect, it } from 'vitest';
import {
  generateRefreshToken,
  getRefreshCookieBaseOptions,
  getRefreshTokenExpiresAt,
  hashRefreshToken,
  REFRESH_TOKEN_TTL_MS,
} from '../../src/utils/refreshToken.js';

describe('refreshToken utility', () => {
  it('generates distinct high-entropy opaque tokens and deterministic SHA-256 hex hashes', () => {
    const tokenA = generateRefreshToken();
    const tokenB = generateRefreshToken();

    expect(tokenA).not.toBe(tokenB);
    expect(tokenA.length).toBeGreaterThanOrEqual(64);
    expect(tokenA).toMatch(/^[A-Za-z0-9_-]+$/);

    const hashA1 = hashRefreshToken(tokenA);
    const hashA2 = hashRefreshToken(tokenA);
    expect(hashA1).toBe(hashA2);
    expect(hashA1).toMatch(/^[a-f0-9]{64}$/);
    expect(hashA1).not.toBe(tokenA);
  });

  it('computes 7-day expiry and strict HTTP-only cookie defaults', () => {
    const now = new Date('2026-12-12T00:00:00.000Z');
    const expiresAt = getRefreshTokenExpiresAt(now);

    expect(expiresAt.getTime() - now.getTime()).toBe(REFRESH_TOKEN_TTL_MS);
    expect(REFRESH_TOKEN_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);

    const cookieOptions = getRefreshCookieBaseOptions();
    expect(cookieOptions.httpOnly).toBe(true);
    expect(cookieOptions.sameSite).toBe('strict');
    expect(cookieOptions.path).toBe('/api/v1/auth');
    expect(cookieOptions.secure).toBe(false);
  });
});
