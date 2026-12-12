import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createLoginRateLimiter } from '../../src/middleware/rateLimiter.js';

describe('createLoginRateLimiter', () => {
  it('returns standardized 429 error response once the request limit is exceeded', async () => {
    const testApp = express();
    testApp.post('/login', createLoginRateLimiter({ windowMs: 60_000, limit: 2 }), (_req, res) => {
      res.status(200).json({ ok: true });
    });

    const first = await request(testApp).post('/login');
    const second = await request(testApp).post('/login');
    const third = await request(testApp).post('/login');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(third.status).toBe(429);
    expect(third.body).toEqual({
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many login attempts, please try again later',
      },
    });
  });
});
