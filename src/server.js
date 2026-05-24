import app from './app.js';
import config from './config/env.js';
import { initDb } from './config/db.js';
import { connectRedis } from './config/redis.js';
import logger from './utils/logger.js';

const startServer = async () => {
  try {
    logger.info('Starting Authentication API Server...');

    // Initialize databases
    await initDb();
    await connectRedis();

    // Start Express listener
    const server = app.listen(config.port, () => {
      logger.info(`================================================`);
      logger.info(` Server is running on port: ${config.port}`);
      logger.info(` Mode: ${config.env}`);
      logger.info(` URL:  ${config.appUrl}`);
      logger.info(`================================================`);
    });

    // Handle process termination gracefully
    const shutdown = (signal) => {
      logger.info(`Received ${signal}. Graceful shutdown initiated.`);
      server.close(() => {
        logger.info('HTTP server closed. Exiting process.');
        process.exit(0);
      });

      // Force shutdown after 10s if connections linger
      setTimeout(() => {
        logger.error('Forceful shutdown executed after timeout.');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

  } catch (error) {
    logger.error('Fatal error during startup:', error);
    process.exit(1);
  }
};

startServer();
