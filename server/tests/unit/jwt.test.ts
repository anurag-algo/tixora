import { Role } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.js';
import {
  ACCESS_TOKEN_EXPIRES_IN_SECONDS,
  signAccessToken,
  verifyAccessToken,
} from '../../src/utils/jwt.js';

describe('jwt utility', () => {
  it('signs and verifies an HS256 access token with expected claims and 15-minute expiry', () => {
    const token = signAccessToken({ userId: 'user-123', role: Role.USER });
    const decoded = jwt.decode(token, { complete: true });

    expect(decoded?.header.alg).toBe('HS256');

    const verified = verifyAccessToken(token);
    expect(verified.sub).toBe('user-123');
    expect(verified.role).toBe(Role.USER);
    expect(verified.iss).toBe(env.JWT_ISSUER);
    expect(verified.aud).toBe(env.JWT_AUDIENCE);
    expect(typeof verified.jti).toBe('string');
    expect(verified.exp - verified.iat).toBe(ACCESS_TOKEN_EXPIRES_IN_SECONDS);
    expect(ACCESS_TOKEN_EXPIRES_IN_SECONDS).toBe(900);
  });

  it('rejects tokens signed with a different algorithm or secret', () => {
    const hs384Token = jwt.sign({ role: Role.USER }, env.JWT_ACCESS_SECRET, {
      algorithm: 'HS384',
      subject: 'user-123',
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      expiresIn: '15m',
    });

    expect(() => verifyAccessToken(hs384Token)).toThrow();

    const wrongSecretToken = jwt.sign(
      { role: Role.USER },
      'different-secret-at-least-32-characters-long',
      {
        algorithm: 'HS256',
        subject: 'user-123',
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        expiresIn: '15m',
      },
    );

    expect(() => verifyAccessToken(wrongSecretToken)).toThrow();
  });
});
