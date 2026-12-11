import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { app } from '../../src/app.js';

const ISO_8601_UTC_REGEX = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

describe('GET /api/v1/health', () => {
  it('returns HTTP 200 with the standardized healthy response payload', async () => {
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('Tixora API is healthy');
    expect(response.body.data).toBeDefined();
    expect(response.body.data.status).toBe('healthy');
  });

  it('returns a valid ISO 8601 timestamp representing a valid date', async () => {
    const beforeRequest = Date.now();
    const response = await request(app).get('/api/v1/health');
    const afterRequest = Date.now();

    expect(response.status).toBe(200);

    const timestamp: unknown = response.body.data?.timestamp;
    expect(typeof timestamp).toBe('string');
    expect(timestamp).toMatch(ISO_8601_UTC_REGEX);

    const parsedTime = Date.parse(timestamp as string);
    expect(Number.isNaN(parsedTime)).toBe(false);
    expect(new Date(parsedTime).toISOString()).toBe(timestamp);
    expect(parsedTime).toBeGreaterThanOrEqual(beforeRequest - 1000);
    expect(parsedTime).toBeLessThanOrEqual(afterRequest + 1000);
  });

  it('returns the standardized 404 error response for unknown API routes', async () => {
    const response = await request(app).get('/api/v1/unknown-route');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found: GET /api/v1/unknown-route',
      },
    });
  });

  it('does not accept POST /api/v1/health as a valid health endpoint', async () => {
    const response = await request(app).post('/api/v1/health');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found: POST /api/v1/health',
      },
    });
  });
});
