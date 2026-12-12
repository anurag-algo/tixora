import { randomUUID } from 'node:crypto';
import type { Role } from '@prisma/client';
import jwt, { type JwtPayload } from 'jsonwebtoken';
import { env } from '../config/env.js';

export const ACCESS_TOKEN_ALGORITHM: jwt.Algorithm = 'HS256';
export const ACCESS_TOKEN_EXPIRES_IN_SECONDS = 15 * 60;

export interface AccessTokenInput {
  userId: string;
  role: Role;
}

export interface AccessTokenClaims extends JwtPayload {
  sub: string;
  role: Role;
  iss: string;
  aud: string;
  iat: number;
  exp: number;
  jti: string;
}

/**
 * Sign a short-lived (15-minute) HS256 access JWT with standard security claims.
 */
export function signAccessToken({ userId, role }: AccessTokenInput): string {
  return jwt.sign({ role }, env.JWT_ACCESS_SECRET, {
    algorithm: ACCESS_TOKEN_ALGORITHM,
    subject: userId,
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: ACCESS_TOKEN_EXPIRES_IN_SECONDS,
    jwtid: randomUUID(),
  });
}

/**
 * Verify an access JWT using the configured secret, explicit HS256 algorithm, issuer, and audience.
 */
export function verifyAccessToken(token: string): AccessTokenClaims {
  return jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: [ACCESS_TOKEN_ALGORITHM],
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
  }) as AccessTokenClaims;
}
