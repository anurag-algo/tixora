import { rateLimit, type RateLimitRequestHandler } from 'express-rate-limit';
import { env } from '../config/env.js';

export interface LoginRateLimiterOptions {
  windowMs?: number;
  limit?: number;
}

/**
 * Create a rate limiter for login attempts returning standardized 429 JSON responses.
 */
export function createLoginRateLimiter(
  options: LoginRateLimiterOptions = {},
): RateLimitRequestHandler {
  return rateLimit({
    windowMs: options.windowMs ?? 15 * 60 * 1000,
    limit: options.limit ?? env.LOGIN_RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many login attempts, please try again later',
        },
      });
    },
  });
}
