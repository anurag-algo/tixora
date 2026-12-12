import argon2 from 'argon2';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';

const REGISTER_ENDPOINT = '/api/v1/auth/register';

const validUserPayload = {
  name: 'Alice Johnson',
  email: 'alice@example.com',
  password: 'StrongPassword1!',
};

describe('POST /api/v1/auth/register', () => {
  beforeAll(async () => {
    expect(env.NODE_ENV).toBe('test');
    expect(env.TEST_DATABASE_URL).toContain('tixora_test');
    await prisma.$connect();
  });

  beforeEach(async () => {
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await disconnectPrisma();
  });

  it('registers a valid user and returns 201 Created without exposing password data', async () => {
    const response = await request(app).post(REGISTER_ENDPOINT).send(validUserPayload);

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('User registered successfully');

    const user = response.body.data?.user;
    expect(user).toBeDefined();
    expect(typeof user.id).toBe('string');
    expect(user.name).toBe(validUserPayload.name);
    expect(user.email).toBe(validUserPayload.email);
    expect(user.role).toBe('USER');
    expect(typeof user.createdAt).toBe('string');

    expect(user).not.toHaveProperty('password');
    expect(user).not.toHaveProperty('passwordHash');
    expect(user).not.toHaveProperty('password_hash');
    expect(JSON.stringify(response.body)).not.toContain(validUserPayload.password);
    expect(JSON.stringify(response.body)).not.toContain('$argon2id$');
  });

  it('normalizes email and stores password as an Argon2id hash with USER role by default', async () => {
    const response = await request(app).post(REGISTER_ENDPOINT).send({
      name: '  Bob Smith  ',
      email: '  Bob.Smith@Example.COM  ',
      password: 'StrongPassword1!',
    });

    expect(response.status).toBe(201);
    expect(response.body.data.user.email).toBe('bob.smith@example.com');
    expect(response.body.data.user.name).toBe('Bob Smith');
    expect(response.body.data.user.role).toBe('USER');

    const storedUser = await prisma.user.findUnique({
      where: { email: 'bob.smith@example.com' },
    });

    expect(storedUser).not.toBeNull();
    expect(storedUser?.role).toBe('USER');
    expect(storedUser?.passwordHash).not.toBe('StrongPassword1!');
    expect(storedUser?.passwordHash.startsWith('$argon2id$')).toBe(true);

    const passwordMatches = await argon2.verify(storedUser!.passwordHash, 'StrongPassword1!');
    expect(passwordMatches).toBe(true);
  });

  it('prevents the client from assigning an ADMIN role or custom user id', async () => {
    const customId = '00000000-0000-0000-0000-000000000001';

    const response = await request(app).post(REGISTER_ENDPOINT).send({
      id: customId,
      name: 'Privilege Escalation Test',
      email: 'escalate@example.com',
      password: 'StrongPassword1!',
      role: 'ADMIN',
    });

    expect(response.status).toBe(201);
    expect(response.body.data.user.role).toBe('USER');
    expect(response.body.data.user.id).not.toBe(customId);

    const storedUser = await prisma.user.findUnique({
      where: { email: 'escalate@example.com' },
    });

    expect(storedUser).not.toBeNull();
    expect(storedUser?.role).toBe('USER');
    expect(storedUser?.id).not.toBe(customId);
  });

  it('returns 409 Conflict when registering a duplicate email (case-insensitive)', async () => {
    const firstResponse = await request(app).post(REGISTER_ENDPOINT).send(validUserPayload);
    expect(firstResponse.status).toBe(201);

    const duplicateResponse = await request(app).post(REGISTER_ENDPOINT).send({
      name: 'Another Alice',
      email: 'ALICE@EXAMPLE.COM',
      password: 'AnotherStrongPassword1!',
    });

    expect(duplicateResponse.status).toBe(409);
    expect(duplicateResponse.body.error?.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('handles concurrent registration requests with the same email safely', async () => {
    const [resA, resB] = await Promise.all([
      request(app).post(REGISTER_ENDPOINT).send(validUserPayload),
      request(app).post(REGISTER_ENDPOINT).send({
        name: 'Concurrent Alice',
        email: 'Alice@example.com',
        password: 'AnotherStrongPassword1!',
      }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const usersCount = await prisma.user.count({
      where: { email: 'alice@example.com' },
    });
    expect(usersCount).toBe(1);
  });

  it('returns 400 validation error for an invalid email', async () => {
    const response = await request(app).post(REGISTER_ENDPOINT).send({
      name: 'Alice Johnson',
      email: 'not-an-email',
      password: 'StrongPassword1!',
    });

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 validation error when required fields are missing', async () => {
    const emptyBodyResponse = await request(app).post(REGISTER_ENDPOINT).send({});
    expect(emptyBodyResponse.status).toBe(400);
    expect(emptyBodyResponse.body.error?.code).toBe('VALIDATION_ERROR');

    const missingPasswordResponse = await request(app).post(REGISTER_ENDPOINT).send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
    });
    expect(missingPasswordResponse.status).toBe(400);
    expect(missingPasswordResponse.body.error?.code).toBe('VALIDATION_ERROR');

    const missingNameResponse = await request(app).post(REGISTER_ENDPOINT).send({
      email: 'alice@example.com',
      password: 'StrongPassword1!',
    });
    expect(missingNameResponse.status).toBe(400);
    expect(missingNameResponse.body.error?.code).toBe('VALIDATION_ERROR');
  });

  it.each([
    ['too short', 'Ab1!'],
    ['missing uppercase', 'weakpassword1!'],
    ['missing lowercase', 'WEAKPASSWORD1!'],
    ['missing digit', 'WeakPassword!'],
    ['missing special character', 'WeakPassword1'],
  ])('returns 400 validation error for weak password (%s)', async (_reason, weakPassword) => {
    const response = await request(app).post(REGISTER_ENDPOINT).send({
      name: 'Alice Johnson',
      email: 'alice@example.com',
      password: weakPassword,
    });

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
  });
});
