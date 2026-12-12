import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';

const REGISTER_ENDPOINT = '/api/v1/auth/register';
const LOGIN_ENDPOINT = '/api/v1/auth/login';
const REFRESH_ENDPOINT = '/api/v1/auth/refresh';
const REFRESH_COOKIE_NAME = 'tixora_refresh_token';

const testUser = {
  name: 'Refresh Test User',
  email: 'refresh.user@example.com',
  password: 'StrongPassword1!',
};

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function extractSetCookieHeader(headers: Record<string, unknown>, cookieName: string): string {
  const rawCookies = headers['set-cookie'];
  const cookieList = Array.isArray(rawCookies)
    ? rawCookies
    : typeof rawCookies === 'string'
      ? [rawCookies]
      : [];

  const match = cookieList.find((c) => typeof c === 'string' && c.startsWith(`${cookieName}=`));
  if (!match) {
    throw new Error(`Expected Set-Cookie header for ${cookieName}`);
  }
  return match;
}

function extractCookieValue(setCookieHeader: string, cookieName: string): string {
  const prefix = `${cookieName}=`;
  const start = setCookieHeader.indexOf(prefix);
  if (start === -1) {
    throw new Error(`Cookie ${cookieName} not found in header`);
  }
  const rest = setCookieHeader.slice(start + prefix.length);
  const end = rest.indexOf(';');
  return decodeURIComponent(end === -1 ? rest : rest.slice(0, end));
}

describe('POST /api/v1/auth/refresh & session management', () => {
  beforeAll(async () => {
    expect(env.NODE_ENV).toBe('test');
    expect(env.TEST_DATABASE_URL).toContain('tixora_test');
    await prisma.$connect();
  });

  beforeEach(async () => {
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.authSession.deleteMany();
    await prisma.user.deleteMany();
    await disconnectPrisma();
  });

  async function registerAndLogin() {
    const registerRes = await request(app).post(REGISTER_ENDPOINT).send(testUser);
    expect(registerRes.status).toBe(201);

    const loginRes = await request(app).post(LOGIN_ENDPOINT).send({
      email: testUser.email,
      password: testUser.password,
    });
    expect(loginRes.status).toBe(200);

    return {
      userId: registerRes.body.data.user.id as string,
      loginRes,
    };
  }

  it('sets HTTP-only refresh cookie on login and stores only SHA-256 hash with 7-day expiry in AuthSession', async () => {
    const beforeLogin = Date.now();
    const { userId, loginRes } = await registerAndLogin();

    const setCookieHeader = extractSetCookieHeader(loginRes.headers, REFRESH_COOKIE_NAME);
    expect(setCookieHeader).toContain('HttpOnly');
    expect(setCookieHeader).toContain('SameSite=Strict');
    expect(setCookieHeader).toContain('Path=/api/v1/auth');

    const rawRefreshToken = extractCookieValue(setCookieHeader, REFRESH_COOKIE_NAME);
    expect(rawRefreshToken.length).toBeGreaterThanOrEqual(40);
    expect(JSON.stringify(loginRes.body)).not.toContain(rawRefreshToken);

    const expectedHash = sha256Hex(rawRefreshToken);
    const session = await prisma.authSession.findUnique({
      where: { tokenHash: expectedHash },
    });

    expect(session).not.toBeNull();
    expect(session?.userId).toBe(userId);
    expect(session?.tokenHash).toBe(expectedHash);
    expect(session?.tokenHash).not.toBe(rawRefreshToken);
    expect(session?.usedAt).toBeNull();
    expect(session?.revokedAt).toBeNull();

    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
    const expiresAtMs = session!.expiresAt.getTime();
    expect(expiresAtMs).toBeGreaterThanOrEqual(beforeLogin + sevenDaysMs - 10_000);
    expect(expiresAtMs).toBeLessThanOrEqual(Date.now() + sevenDaysMs + 10_000);
  });

  it('rotates refresh token and issues a new 15-minute access JWT on valid refresh', async () => {
    const { userId, loginRes } = await registerAndLogin();
    const initialSetCookie = extractSetCookieHeader(loginRes.headers, REFRESH_COOKIE_NAME);
    const token1 = extractCookieValue(initialSetCookie, REFRESH_COOKIE_NAME);
    const hash1 = sha256Hex(token1);

    const refreshRes = await request(app)
      .post(REFRESH_ENDPOINT)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${token1}`);

    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.success).toBe(true);
    expect(refreshRes.body.message).toBe('Token refreshed successfully');

    const { accessToken, tokenType, expiresIn, user } = refreshRes.body.data ?? {};
    expect(typeof accessToken).toBe('string');
    expect(tokenType).toBe('Bearer');
    expect(expiresIn).toBe(900);
    expect(user?.id).toBe(userId);

    const verified = jwt.verify(accessToken, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    }) as jwt.JwtPayload;
    expect(verified.sub).toBe(userId);
    expect(verified.exp! - verified.iat!).toBe(900);

    const rotatedSetCookie = extractSetCookieHeader(refreshRes.headers, REFRESH_COOKIE_NAME);
    const token2 = extractCookieValue(rotatedSetCookie, REFRESH_COOKIE_NAME);
    expect(token2).not.toBe(token1);

    const oldSession = await prisma.authSession.findUnique({ where: { tokenHash: hash1 } });
    const newSession = await prisma.authSession.findUnique({
      where: { tokenHash: sha256Hex(token2) },
    });

    expect(oldSession?.usedAt).not.toBeNull();
    expect(newSession).not.toBeNull();
    expect(newSession?.familyId).toBe(oldSession?.familyId);
    expect(newSession?.usedAt).toBeNull();
    expect(newSession?.revokedAt).toBeNull();
  });

  it('detects refresh token replay and revokes the entire session family', async () => {
    const { loginRes } = await registerAndLogin();
    const token1 = extractCookieValue(
      extractSetCookieHeader(loginRes.headers, REFRESH_COOKIE_NAME),
      REFRESH_COOKIE_NAME,
    );

    const rotateRes = await request(app)
      .post(REFRESH_ENDPOINT)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${token1}`);
    expect(rotateRes.status).toBe(200);

    const token2 = extractCookieValue(
      extractSetCookieHeader(rotateRes.headers, REFRESH_COOKIE_NAME),
      REFRESH_COOKIE_NAME,
    );

    // Replay the already-used token1
    const replayRes = await request(app)
      .post(REFRESH_ENDPOINT)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${token1}`);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error?.code).toBe('INVALID_REFRESH_TOKEN');

    // Subsequent use of token2 in the same family must now be rejected too
    const afterReplayRes = await request(app)
      .post(REFRESH_ENDPOINT)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${token2}`);
    expect(afterReplayRes.status).toBe(401);

    const familySessions = await prisma.authSession.findMany();
    expect(familySessions).toHaveLength(2);
    expect(familySessions.every((s) => s.revokedAt !== null)).toBe(true);
  });

  it('handles concurrent refresh requests safely using transaction locking', async () => {
    const { loginRes } = await registerAndLogin();
    const token1 = extractCookieValue(
      extractSetCookieHeader(loginRes.headers, REFRESH_COOKIE_NAME),
      REFRESH_COOKIE_NAME,
    );

    const [resA, resB] = await Promise.all([
      request(app).post(REFRESH_ENDPOINT).set('Cookie', `${REFRESH_COOKIE_NAME}=${token1}`),
      request(app).post(REFRESH_ENDPOINT).set('Cookie', `${REFRESH_COOKIE_NAME}=${token1}`),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([200, 401]);
  });

  it('rejects expired refresh tokens with 401', async () => {
    const { loginRes } = await registerAndLogin();
    const token1 = extractCookieValue(
      extractSetCookieHeader(loginRes.headers, REFRESH_COOKIE_NAME),
      REFRESH_COOKIE_NAME,
    );

    await prisma.authSession.update({
      where: { tokenHash: sha256Hex(token1) },
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    const response = await request(app)
      .post(REFRESH_ENDPOINT)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${token1}`);

    expect(response.status).toBe(401);
    expect(response.body.error?.code).toBe('INVALID_REFRESH_TOKEN');
  });

  it('rejects missing or unknown refresh token cookies with 401', async () => {
    const missingRes = await request(app).post(REFRESH_ENDPOINT);
    expect(missingRes.status).toBe(401);
    expect(missingRes.body.error?.code).toBe('INVALID_REFRESH_TOKEN');

    const unknownRes = await request(app)
      .post(REFRESH_ENDPOINT)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=nonexistent-random-token-value`);
    expect(unknownRes.status).toBe(401);
    expect(unknownRes.body.error?.code).toBe('INVALID_REFRESH_TOKEN');
  });
});
