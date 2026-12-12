import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../../src/app.js';
import { env } from '../../src/config/env.js';
import { disconnectPrisma, prisma } from '../../src/lib/prisma.js';

const REGISTER_ENDPOINT = '/api/v1/auth/register';
const LOGIN_ENDPOINT = '/api/v1/auth/login';

const testUser = {
  name: 'Alice Johnson',
  email: 'alice@example.com',
  password: 'StrongPassword1!',
};

describe('POST /api/v1/auth/login', () => {
  beforeAll(async () => {
    expect(env.NODE_ENV).toBe('test');
    expect(env.TEST_DATABASE_URL).toContain('tixora_test');
    await prisma.$connect();
  });

  beforeEach(async () => {
    vi.restoreAllMocks();
    await prisma.user.deleteMany();
  });

  afterAll(async () => {
    await prisma.user.deleteMany();
    await disconnectPrisma();
  });

  it('logs in with valid credentials and returns 200 with user info and signed 15-minute access JWT', async () => {
    const registerResponse = await request(app).post(REGISTER_ENDPOINT).send(testUser);
    expect(registerResponse.status).toBe(201);
    const registeredUserId = registerResponse.body.data.user.id as string;

    const verifySpy = vi.spyOn(argon2, 'verify');

    const response = await request(app).post(LOGIN_ENDPOINT).send({
      email: '  ALICE@Example.COM  ',
      password: testUser.password,
    });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('Login successful');
    expect(verifySpy).toHaveBeenCalledTimes(1);

    const { accessToken, tokenType, expiresIn, user } = response.body.data ?? {};
    expect(typeof accessToken).toBe('string');
    expect(tokenType).toBe('Bearer');
    expect(expiresIn).toBe(900);

    expect(user).toBeDefined();
    expect(user.id).toBe(registeredUserId);
    expect(user.email).toBe(testUser.email);
    expect(user.name).toBe(testUser.name);
    expect(user.role).toBe('USER');
    expect(user).not.toHaveProperty('password');
    expect(user).not.toHaveProperty('passwordHash');
    expect(user).not.toHaveProperty('password_hash');
    expect(JSON.stringify(response.body)).not.toContain(testUser.password);
    expect(JSON.stringify(response.body)).not.toContain('$argon2id$');

    const decodedComplete = jwt.decode(accessToken, { complete: true });
    expect(decodedComplete?.header.alg).toBe('HS256');

    const verified = jwt.verify(accessToken, env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    }) as jwt.JwtPayload;

    expect(verified.sub).toBe(registeredUserId);
    expect(verified['role']).toBe('USER');
    expect(verified.iss).toBe(env.JWT_ISSUER);
    expect(verified.aud).toBe(env.JWT_AUDIENCE);
    expect(typeof verified.iat).toBe('number');
    expect(typeof verified.exp).toBe('number');
    expect(typeof verified.jti).toBe('string');
    expect(verified.jti!.length).toBeGreaterThan(0);
    expect(verified.exp! - verified.iat!).toBe(15 * 60);
  });

  it('returns identical generic 401 error for incorrect password and unregistered email', async () => {
    const registerResponse = await request(app).post(REGISTER_ENDPOINT).send(testUser);
    expect(registerResponse.status).toBe(201);

    const wrongPasswordResponse = await request(app).post(LOGIN_ENDPOINT).send({
      email: testUser.email,
      password: 'WrongPassword1!',
    });

    const unknownEmailResponse = await request(app).post(LOGIN_ENDPOINT).send({
      email: 'nonexistent@example.com',
      password: testUser.password,
    });

    expect(wrongPasswordResponse.status).toBe(401);
    expect(unknownEmailResponse.status).toBe(401);
    expect(wrongPasswordResponse.body).toEqual({
      error: {
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      },
    });
    expect(unknownEmailResponse.body).toEqual(wrongPasswordResponse.body);
  });

  it('returns 400 validation error when email or password is missing', async () => {
    const emptyBodyResponse = await request(app).post(LOGIN_ENDPOINT).send({});
    expect(emptyBodyResponse.status).toBe(400);
    expect(emptyBodyResponse.body.error?.code).toBe('VALIDATION_ERROR');

    const missingPasswordResponse = await request(app).post(LOGIN_ENDPOINT).send({
      email: testUser.email,
    });
    expect(missingPasswordResponse.status).toBe(400);
    expect(missingPasswordResponse.body.error?.code).toBe('VALIDATION_ERROR');

    const missingEmailResponse = await request(app).post(LOGIN_ENDPOINT).send({
      password: testUser.password,
    });
    expect(missingEmailResponse.status).toBe(400);
    expect(missingEmailResponse.body.error?.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 validation error for an invalid email format', async () => {
    const response = await request(app).post(LOGIN_ENDPOINT).send({
      email: 'invalid-email-format',
      password: testUser.password,
    });

    expect(response.status).toBe(400);
    expect(response.body.error?.code).toBe('VALIDATION_ERROR');
  });
});
