import { Role } from '@prisma/client';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { authenticate } from '../../src/middleware/authenticate.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

function createProtectedTestApp() {
  const testApp = express();
  testApp.get('/protected', authenticate, (req, res) => {
    res.status(200).json({ user: req.user });
  });
  testApp.use(errorHandler);
  return testApp;
}

describe('authenticate middleware', () => {
  const testApp = createProtectedTestApp();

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

  async function createTestUser(role: Role = Role.USER) {
    const passwordHash = await hashPassword('StrongPassword1!');
    return prisma.user.create({
      data: {
        name: 'Auth Middleware User',
        email: 'auth.middleware@example.com',
        passwordHash,
        role,
      },
    });
  }

  it('authenticates a valid Bearer JWT and attaches current user and role from PostgreSQL', async () => {
    const user = await createTestUser(Role.USER);
    const token = signAccessToken({ userId: user.id, role: Role.USER });

    // Promote user in DB after token issuance to verify middleware loads current DB role
    await prisma.user.update({
      where: { id: user.id },
      data: { role: Role.ADMIN },
    });

    const response = await request(testApp)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({
      id: user.id,
      name: user.name,
      email: user.email,
      role: Role.ADMIN,
    });
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });

  it('returns standardized 401 when Authorization header is missing', async () => {
    const response = await request(testApp).get('/protected');

    expect(response.status).toBe(401);
    expect(response.body).toEqual({
      error: {
        code: 'UNAUTHORIZED',
        message: 'Authentication required',
      },
    });
  });

  it.each([
    ['Basic dXNlcjpwYXNz'],
    ['Bearer'],
    ['Bearer   '],
    ['Bearer token extra'],
    ['Bearer not-a-valid-jwt'],
  ])('returns standardized 401 for malformed Authorization header (%s)', async (headerValue) => {
    const response = await request(testApp).get('/protected').set('Authorization', headerValue);

    expect(response.status).toBe(401);
    expect(response.body.error?.code).toBe('UNAUTHORIZED');
  });

  it('returns standardized 401 for an expired JWT', async () => {
    const user = await createTestUser();
    const expiredToken = jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
      algorithm: 'HS256',
      subject: user.id,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
      expiresIn: -10,
    });

    const response = await request(testApp)
      .get('/protected')
      .set('Authorization', `Bearer ${expiredToken}`);

    expect(response.status).toBe(401);
    expect(response.body.error?.code).toBe('UNAUTHORIZED');
  });

  it('returns standardized 401 for wrong signature, issuer, or audience', async () => {
    const user = await createTestUser();

    const wrongIssuerToken = jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
      algorithm: 'HS256',
      subject: user.id,
      issuer: 'wrong-issuer',
      audience: env.JWT_AUDIENCE,
      expiresIn: '15m',
    });

    const wrongAudienceToken = jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, {
      algorithm: 'HS256',
      subject: user.id,
      issuer: env.JWT_ISSUER,
      audience: 'wrong-audience',
      expiresIn: '15m',
    });

    const wrongSecretToken = jwt.sign(
      { role: user.role },
      'another-invalid-secret-at-least-32-characters',
      {
        algorithm: 'HS256',
        subject: user.id,
        issuer: env.JWT_ISSUER,
        audience: env.JWT_AUDIENCE,
        expiresIn: '15m',
      },
    );

    for (const token of [wrongIssuerToken, wrongAudienceToken, wrongSecretToken]) {
      const response = await request(testApp)
        .get('/protected')
        .set('Authorization', `Bearer ${token}`);
      expect(response.status).toBe(401);
      expect(response.body.error?.code).toBe('UNAUTHORIZED');
    }
  });

  it('returns standardized 401 when the authenticated user has been deleted', async () => {
    const user = await createTestUser();
    const token = signAccessToken({ userId: user.id, role: user.role });

    await prisma.user.delete({ where: { id: user.id } });

    const response = await request(testApp)
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body.error?.code).toBe('UNAUTHORIZED');
  });
});
