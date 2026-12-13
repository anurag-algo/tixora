import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

export function normalizeOrigin(origin: string): string {
  return origin.trim().replace(/\/+$/, '');
}

export function parseClientOrigins(rawOrigins: string): string[] {
  return rawOrigins
    .split(',')
    .map((item) => normalizeOrigin(item))
    .filter((item) => item.length > 0);
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CLIENT_ORIGIN: z
      .string()
      .default('http://localhost:5173')
      .refine((value) => {
        const origins = parseClientOrigins(value);
        return (
          origins.length > 0 &&
          origins.every((origin) => {
            try {
              const parsed = new URL(origin);
              return parsed.protocol === 'http:' || parsed.protocol === 'https:';
            } catch {
              return false;
            }
          })
        );
      }, 'CLIENT_ORIGIN must contain one or more valid http/https origin URLs'),
    DATABASE_URL: z.string().min(1).optional(),
    TEST_DATABASE_URL: z.string().min(1).optional(),
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters long'),
    JWT_ISSUER: z.string().min(1).default('tixora-api'),
    JWT_AUDIENCE: z.string().min(1).default('tixora-client'),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
    REFRESH_COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('strict'),
  })
  .refine((data) => data.NODE_ENV === 'test' || Boolean(data.DATABASE_URL), {
    message: 'DATABASE_URL is required outside the test environment',
    path: ['DATABASE_URL'],
  })
  .refine((data) => data.REFRESH_COOKIE_SAME_SITE !== 'none' || data.NODE_ENV === 'production', {
    message: 'REFRESH_COOKIE_SAME_SITE=none requires NODE_ENV=production so Secure cookies apply',
    path: ['REFRESH_COOKIE_SAME_SITE'],
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('Invalid environment configuration:', parsedEnv.error.flatten().fieldErrors);
  throw new Error('Invalid environment variables');
}

export const env = {
  ...parsedEnv.data,
  ALLOWED_ORIGINS: parseClientOrigins(parsedEnv.data.CLIENT_ORIGIN),
};

export type Env = typeof env;
