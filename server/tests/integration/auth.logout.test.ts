import { createHash } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { REFRESH_COOKIE_NAME } from '../../src/utils/refreshToken.js';

const REGISTER_ENDPOINT = '/api/v1/auth/register';
const LOGIN_ENDPOINT = '/api/v1/auth/login';
const REFRESH_ENDPOINT = '/api/v1/auth/refresh';
const LOGOUT_ENDPOINT = '/api/v1/auth/logout';
const LOGOUT_ALL_ENDPOINT = '/api/v1/auth/logout-all';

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

describe('POST /api/v1/auth/logout & POST /api/v1/auth/logout-all', () => {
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

  async function registerAndLogin(email = 'logout.user@example.com') {
    const regRes = await request(app).post(REGISTER_ENDPOINT).send({
      name: 'Logout Test User',
      email,
      password: 'StrongPassword1!',
    });
    expect(regRes.status).toBe(201);

    const loginRes = await request(app).post(LOGIN_ENDPOINT).send({
      email,
      password: 'StrongPassword1!',
    });
    expect(loginRes.status).toBe(200);

    const setCookie = extractSetCookieHeader(loginRes.headers, REFRESH_COOKIE_NAME);
    const refreshToken = extractCookieValue(setCookie, REFRESH_COOKIE_NAME);

    return {
      userId: regRes.body.data.user.id as string,
      accessToken: loginRes.body.data.accessToken as string,
      refreshToken,
    };
  }

  async function loginExisting(email: string) {
    const loginRes = await request(app).post(LOGIN_ENDPOINT).send({
      email,
      password: 'StrongPassword1!',
    });
    expect(loginRes.status).toBe(200);

    const setCookie = extractSetCookieHeader(loginRes.headers, REFRESH_COOKIE_NAME);
    const refreshToken = extractCookieValue(setCookie, REFRESH_COOKIE_NAME);

    return {
      accessToken: loginRes.body.data.accessToken as string,
      refreshToken,
    };
  }

  it('revokes only the current session and clears cookie on POST /api/v1/auth/logout', async () => {
    const session1 = await registerAndLogin('logout.single@example.com');
    const session2 = await loginExisting('logout.single@example.com');

    const logoutRes = await request(app)
      .post(LOGOUT_ENDPOINT)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${session1.refreshToken}`);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body).toEqual({
      success: true,
      message: 'Logged out successfully',
      data: null,
    });

    const clearedCookie = extractSetCookieHeader(logoutRes.headers, REFRESH_COOKIE_NAME);
    expect(clearedCookie).toContain(`${REFRESH_COOKIE_NAME}=;`);
    expect(clearedCookie).toContain('HttpOnly');

    const dbSession1 = await prisma.authSession.findUnique({
      where: { tokenHash: sha256Hex(session1.refreshToken) },
    });
    const dbSession2 = await prisma.authSession.findUnique({
      where: { tokenHash: sha256Hex(session2.refreshToken) },
    });

    expect(dbSession1?.revokedAt).not.toBeNull();
    expect(dbSession2?.revokedAt).toBeNull();

    // Revoked refresh token cannot be reused
    const reuseRes = await request(app)
      .post(REFRESH_ENDPOINT)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${session1.refreshToken}`);
    expect(reuseRes.status).toBe(401);

    // Other independent session remains valid
    const otherSessionRefresh = await request(app)
      .post(REFRESH_ENDPOINT)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${session2.refreshToken}`);
    expect(otherSessionRefresh.status).toBe(200);
  });

  it('clears cookie and returns 200 idempotently when logging out without a cookie', async () => {
    const logoutRes = await request(app).post(LOGOUT_ENDPOINT);

    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body.success).toBe(true);

    const clearedCookie = extractSetCookieHeader(logoutRes.headers, REFRESH_COOKIE_NAME);
    expect(clearedCookie).toContain(`${REFRESH_COOKIE_NAME}=;`);
  });

  it('requires authentication on POST /api/v1/auth/logout-all', async () => {
    const unauthRes = await request(app).post(LOGOUT_ALL_ENDPOINT);
    expect(unauthRes.status).toBe(401);
    expect(unauthRes.body.error?.code).toBe('UNAUTHORIZED');
  });

  it('revokes all sessions for the authenticated user without affecting other users', async () => {
    const userA1 = await registerAndLogin('usera@example.com');
    const userA2 = await loginExisting('usera@example.com');
    const userB = await registerAndLogin('userb@example.com');

    const logoutAllRes = await request(app)
      .post(LOGOUT_ALL_ENDPOINT)
      .set('Authorization', `Bearer ${userA1.accessToken}`);

    expect(logoutAllRes.status).toBe(200);
    expect(logoutAllRes.body).toEqual({
      success: true,
      message: 'All sessions revoked successfully',
      data: {
        revokedCount: 2,
      },
    });

    const clearedCookie = extractSetCookieHeader(logoutAllRes.headers, REFRESH_COOKIE_NAME);
    expect(clearedCookie).toContain(`${REFRESH_COOKIE_NAME}=;`);

    const userASessions = await prisma.authSession.findMany({
      where: { userId: userA1.userId },
    });
    expect(userASessions).toHaveLength(2);
    expect(userASessions.every((s) => s.revokedAt !== null)).toBe(true);

    // Neither of User A's refresh tokens can be reused
    const reuseA1 = await request(app)
      .post(REFRESH_ENDPOINT)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${userA1.refreshToken}`);
    const reuseA2 = await request(app)
      .post(REFRESH_ENDPOINT)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${userA2.refreshToken}`);
    expect(reuseA1.status).toBe(401);
    expect(reuseA2.status).toBe(401);

    // User B's session remains active
    const refreshB = await request(app)
      .post(REFRESH_ENDPOINT)
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${userB.refreshToken}`);
    expect(refreshB.status).toBe(200);
  });
});
