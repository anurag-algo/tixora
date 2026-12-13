import type { Server } from 'node:http';
import { app } from './app.js';
import { env } from './config/env.js';
import { logger, serializeSafeError } from './lib/logger.js';
import { disconnectPrisma } from './lib/prisma.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const server: Server = app.listen(env.PORT, '0.0.0.0', () => {
  logger.info({ port: env.PORT, host: '0.0.0.0', env: env.NODE_ENV }, 'Tixora server listening');
});

let isShuttingDown = false;

function shutdown(signal: string): void {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.info({ signal }, 'Starting graceful shutdown');

  const forceExitTimer = setTimeout(() => {
    logger.error('Graceful shutdown timed out; forcing exit.');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExitTimer.unref();

  server.close((err) => {
    void (async () => {
      try {
        await disconnectPrisma();
      } catch (disconnectError) {
        logger.error(
          { err: serializeSafeError(disconnectError) },
          'Error disconnecting Prisma during shutdown',
        );
      } finally {
        clearTimeout(forceExitTimer);
        if (err) {
          logger.error({ err: serializeSafeError(err) }, 'Error closing HTTP server');
          process.exit(1);
        }
        logger.info('HTTP server closed cleanly.');
        process.exit(0);
      }
    })();
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
