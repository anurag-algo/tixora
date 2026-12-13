import type { Server } from 'node:http';
import { app } from './app.js';
import { env } from './config/env.js';
import { disconnectPrisma } from './lib/prisma.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const server: Server = app.listen(env.PORT, '0.0.0.0', () => {
  console.info(`Tixora server listening on 0.0.0.0:${env.PORT} (${env.NODE_ENV})`);
});

let isShuttingDown = false;

function shutdown(signal: string): void {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  console.info(`Received ${signal}. Starting graceful shutdown...`);

  const forceExitTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out; forcing exit.');
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);
  forceExitTimer.unref();

  server.close((err) => {
    void (async () => {
      try {
        await disconnectPrisma();
      } catch (disconnectError) {
        console.error('Error disconnecting Prisma:', disconnectError);
      } finally {
        clearTimeout(forceExitTimer);
        if (err) {
          console.error('Error closing HTTP server:', err);
          process.exit(1);
        }
        console.info('HTTP server closed cleanly.');
        process.exit(0);
      }
    })();
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
