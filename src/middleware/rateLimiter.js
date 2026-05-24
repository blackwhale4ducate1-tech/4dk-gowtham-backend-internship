import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import redisClient from '../config/redis.js';
import logger from '../utils/logger.js';
import ApiResponse from '../utils/apiResponse.js';

let store;

try {
  if (redisClient.isReady && process.env.NODE_ENV !== 'test') {
    store = new RedisStore({
      // The sendCommand function executes a raw Redis command on the connection pool
      sendCommand: (...args) => redisClient.sendCommand(...args),
      prefix: 'rl:login:',
    });
  } else {
    logger.warn('Redis client is not ready. Rate limiter is falling back to memory store.');
  }
} catch (error) {
  logger.error('Error initializing Redis rate-limit store:', error);
}

// 5 login/auth attempts per 15 minutes per IP
export const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: true, // Return rate limit info in standard headers
  legacyHeaders: false, // Disable legacy headers
  store: store, // defaults to MemoryStore if store is undefined
  handler: (req, res, next, options) => {
    return ApiResponse.error(res, 'Too many login attempts. Please try again after 15 minutes.', 429);
  },
  skip: (req) => process.env.NODE_ENV === 'test', // Skip rate limits during Jest tests
});

// A general limiter for other endpoints to protect against brute-force/DDoS (e.g. 100 requests per 15 minutes)
export const apiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next, options) => {
    return ApiResponse.error(res, 'Too many requests. Please slow down.', 429);
  },
  skip: (req) => process.env.NODE_ENV === 'test',
});

export default {
  loginRateLimiter,
  apiRateLimiter,
};
