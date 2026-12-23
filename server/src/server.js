import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';

const start = async () => {
  try {
    await connectDatabase();
    const app = createApp();

    const server = app.listen(env.port, '0.0.0.0', () => {
      logger.info(`ShabdBan API listening on http://localhost:${env.port}`, {
        env: env.nodeEnv,
      });
    });

    const shutdown = async (signal) => {
      logger.info(`${signal} received, shutting down gracefully`);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    logger.error('Failed to start ShabdBan API', { error: err.message });
    process.exit(1);
  }
};

start();
