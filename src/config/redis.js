import { createClient } from 'redis';
import config from './env.js';
import logger from '../utils/logger.js';

const redisUrl = `redis://${config.redis.password ? `:${config.redis.password}@` : ''}${config.redis.host}:${config.redis.port}`;

const redisClient = createClient({
  url: redisUrl,
});

redisClient.on('connect', () => {
  logger.debug('Redis client connecting...');
});

redisClient.on('ready', () => {
  logger.debug('Redis client connected and ready to use');
});

redisClient.on('error', (err) => {
  logger.error('Redis client error:', err);
});

/**
 * Connect to Redis
 */
export const connectRedis = async () => {
  try {
    await redisClient.connect();
    logger.info('Redis connected successfully');
  } catch (error) {
    logger.error('Failed to connect to Redis:', error);
    if (config.env !== 'test') {
      throw error;
    }
  }
};

export default redisClient;
