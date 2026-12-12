import { Role } from '@prisma/client';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';
import { authenticate } from '../../src/middleware/authenticate.js';
import { authorizeRoles } from '../../src/middleware/authorize.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { signAccessToken } from '../../src/utils/jwt.js';
import { hashPassword } from '../../src/utils/password.js';

function createRbacTestApp() {
  const testApp = express();

  testApp.get('/customer-area', authenticate, authorizeRoles(Role.USER, Role.ADMIN), (req, res) => {
    res.status(200).json({ role: req.user?.role });
  });

  testApp.get('/admin-area', authenticate, authorizeRoles(Role.ADMIN), (req, res) => {
    res.status(200).json({ role: req.user?.role });
  });

  testApp.get('/missing-auth', authorizeRoles(Role.USER), (_req, res) => {
    res.status(200).json({ ok: true });
  });

  testApp.use(errorHandler);
  return testApp;
}

describe('authorizeRoles middleware', () => {
  const testApp = createRbacTestApp();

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

  async function createUserWithRole(email: string, role: Role) {
    const passwordHash = await hashPassword('StrongPassword1!');
    return prisma.user.create({
      data: {
        name: 'RBAC User',
        email,
        passwordHash,
        role,
      },
    });
  }

  it('allows USER to access customer routes and rejects admin routes with 403', async () => {
    const customer = await createUserWithRole('customer@example.com', Role.USER);
    const token = signAccessToken({ userId: customer.id, role: Role.USER });

    const customerRes = await request(testApp)
      .get('/customer-area')
      .set('Authorization', `Bearer ${token}`);
    expect(customerRes.status).toBe(200);
    expect(customerRes.body.role).toBe(Role.USER);

    const adminRes = await request(testApp)
      .get('/admin-area')
      .set('Authorization', `Bearer ${token}`);
    expect(adminRes.status).toBe(403);
    expect(adminRes.body).toEqual({
      error: {
        code: 'FORBIDDEN',
        message: 'Forbidden: insufficient permissions',
      },
    });
  });

  it('allows ADMIN to access both customer and admin routes', async () => {
    const admin = await createUserWithRole('admin@example.com', Role.ADMIN);
    const token = signAccessToken({ userId: admin.id, role: Role.ADMIN });

    const customerRes = await request(testApp)
      .get('/customer-area')
      .set('Authorization', `Bearer ${token}`);
    expect(customerRes.status).toBe(200);
    expect(customerRes.body.role).toBe(Role.ADMIN);

    const adminRes = await request(testApp)
      .get('/admin-area')
      .set('Authorization', `Bearer ${token}`);
    expect(adminRes.status).toBe(200);
    expect(adminRes.body.role).toBe(Role.ADMIN);
  });

  it('enforces role promotions and demotions stored in PostgreSQL immediately', async () => {
    const user = await createUserWithRole('role.change@example.com', Role.USER);
    const token = signAccessToken({ userId: user.id, role: Role.USER });

    const initialAdminRes = await request(testApp)
      .get('/admin-area')
      .set('Authorization', `Bearer ${token}`);
    expect(initialAdminRes.status).toBe(403);

    // Promote user to ADMIN in DB
    await prisma.user.update({
      where: { id: user.id },
      data: { role: Role.ADMIN },
    });

    const promotedAdminRes = await request(testApp)
      .get('/admin-area')
      .set('Authorization', `Bearer ${token}`);
    expect(promotedAdminRes.status).toBe(200);

    // Demote back to USER in DB
    await prisma.user.update({
      where: { id: user.id },
      data: { role: Role.USER },
    });

    const demotedAdminRes = await request(testApp)
      .get('/admin-area')
      .set('Authorization', `Bearer ${token}`);
    expect(demotedAdminRes.status).toBe(403);
  });

  it('returns 401 if authorizeRoles runs without an authenticated user context', async () => {
    const res = await request(testApp).get('/missing-auth');
    expect(res.status).toBe(401);
    expect(res.body.error?.code).toBe('UNAUTHORIZED');
  });
});
