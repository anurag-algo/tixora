import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config({ quiet: true });

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CLIENT_ORIGIN: z.string().url().default('http://localhost:5173'),
    DATABASE_URL: z.string().min(1).optional(),
    TEST_DATABASE_URL: z.string().min(1).optional(),
    JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters long'),
    JWT_ISSUER: z.string().min(1).default('tixora-api'),
    JWT_AUDIENCE: z.string().min(1).default('tixora-client'),
    LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
  })
  .refine((data) => data.NODE_ENV === 'test' || Boolean(data.DATABASE_URL), {
    message: 'DATABASE_URL is required outside the test environment',
    path: ['DATABASE_URL'],
  });

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('Invalid environment configuration:', parsedEnv.error.flatten().fieldErrors);
  throw new Error('Invalid environment variables');
}

export const env = parsedEnv.data;
export type Env = typeof env;
