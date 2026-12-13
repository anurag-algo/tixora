import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import pg from 'pg';
import { env } from '../config/env.js';
import { logger, serializeSafeError } from './logger.js';

function resolveConnectionString(): string {
  if (env.NODE_ENV === 'test') {
    if (!env.TEST_DATABASE_URL) {
      throw new Error('TEST_DATABASE_URL is required in the test environment');
    }
    return env.TEST_DATABASE_URL;
  }

  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required');
  }

  return env.DATABASE_URL;
}

function getSafeConnectionTarget(connectionString: string): {
  postgresHost: string;
  postgresDatabase: string;
  isPooledHost: boolean;
} {
  try {
    const parsed = new URL(connectionString);
    return {
      postgresHost: parsed.hostname || 'unknown',
      postgresDatabase: parsed.pathname.replace(/^\/+/, '') || 'unknown',
      isPooledHost: parsed.hostname.includes('-pooler'),
    };
  } catch {
    return {
      postgresHost: 'invalid-url',
      postgresDatabase: 'unknown',
      isPooledHost: false,
    };
  }
}

const connectionString = resolveConnectionString();
const pool = new pg.Pool({
  connectionString,
  max: 10,
  idleTimeoutMillis: 20_000,
  connectionTimeoutMillis: 10_000,
});

if (env.NODE_ENV !== 'test') {
  logger.info(getSafeConnectionTarget(connectionString), 'Configured PostgreSQL runtime pool');
}

pool.on('error', (poolError) => {
  if (env.NODE_ENV !== 'test') {
    logger.error({ err: serializeSafeError(poolError) }, 'PostgreSQL pool error');
  }
});

const adapter = new PrismaPg(pool);

export const prisma = new PrismaClient({ adapter });

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
  await pool.end();
}
