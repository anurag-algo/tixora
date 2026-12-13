import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import pg from 'pg';
import { env } from '../config/env.js';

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

const connectionString = resolveConnectionString();
const pool = new pg.Pool({
  connectionString,
  max: 10,
  idleTimeoutMillis: 20_000,
  connectionTimeoutMillis: 10_000,
});

pool.on('error', (poolError) => {
  if (env.NODE_ENV !== 'test') {
    console.error('PostgreSQL pool error:', poolError.message);
  }
});

const adapter = new PrismaPg(pool);

export const prisma = new PrismaClient({ adapter });

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
  await pool.end();
}
