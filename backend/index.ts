import { createApp } from './app.js';
import { config } from './config/index.js';
import { createPgPool, ensureDatabaseExists, initDb } from './database/db.js';
import { logger } from './utils/logger.js';

async function main() {
  await ensureDatabaseExists();
  const pool = createPgPool();
  await initDb(pool);

  const app = createApp(pool);
  const server = app.listen(config.port, () => {
    logger.info('Ajaia Docs API started', { port: config.port, env: config.isProd ? 'production' : 'development' });
  });

  const shutdown = async (signal: string) => {
    logger.info('Shutting down server', { signal });
    server.close(async () => {
      await pool.end();
      logger.info('Server and database pool closed');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', {
      reason: reason instanceof Error ? reason.message : String(reason),
    });
  });
  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception', { error: err.message, stack: err.stack });
    process.exit(1);
  });
}

main().catch((err) => {
  logger.error('Failed to start server', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
