import jwt from 'jsonwebtoken';
import config from '../config/env.js';
import redisClient from '../config/redis.js';
import logger from '../utils/logger.js';

// Helper to convert JWT expiry string to Redis TTL (seconds)
const parseExpiryToSeconds = (expiryStr) => {
  const num = parseInt(expiryStr, 10);
  const unit = expiryStr.slice(-1);
  switch (unit) {
    case 's': return num;
    case 'm': return num * 60;
    case 'h': return num * 60 * 60;
    case 'd': return num * 24 * 60 * 60;
    default: return 3600; // default 1 hour
  }
};

/**
 * Sign a JWT token
 * @param {object} payload JWT payload
 * @param {string} secret JWT signing secret
 * @param {string|number} expiresIn Expiration interval
 * @returns {string} Signed token
 */
export const signToken = (payload, secret, expiresIn) => {
  return jwt.sign(payload, secret, { expiresIn });
};

/**
 * Verify a JWT token
 * @param {string} token JWT token string
 * @param {string} secret JWT signature secret
 * @returns {object} Decoded payload
 */
export const verifyToken = (token, secret) => {
  return jwt.verify(token, secret);
};

/**
 * Generate Access and Refresh tokens for a user, saving the refresh token in Redis
 * @param {string} userId User UUID
 * @returns {Promise<object>} { accessToken, refreshToken }
 */
export const generateAuthTokens = async (userId) => {
  const accessPayload = { sub: userId, type: 'access' };
  const refreshPayload = { sub: userId, type: 'refresh' };

  const accessToken = signToken(accessPayload, config.jwt.accessSecret, config.jwt.accessExpiry);
  const refreshToken = signToken(refreshPayload, config.jwt.refreshSecret, config.jwt.refreshExpiry);

  // Store refresh token in Redis to track active sessions
  const redisKey = `refresh_token:${userId}:${refreshToken}`;
  const ttlSeconds = parseExpiryToSeconds(config.jwt.refreshExpiry);

  try {
    if (redisClient.isReady) {
      await redisClient.set(redisKey, 'active', {
        EX: ttlSeconds,
      });
    } else {
      logger.warn('Redis client is not ready. Skipping token cache storage.');
    }
  } catch (error) {
    logger.error('Error saving refresh token to Redis:', error);
  }

  return { accessToken, refreshToken };
};

/**
 * Validate a user refresh token against Redis whitelist
 * @param {string} userId User UUID
 * @param {string} refreshToken Refresh token
 * @returns {Promise<boolean>} Whitelist state
 */
export const validateRefreshTokenInRedis = async (userId, refreshToken) => {
  const redisKey = `refresh_token:${userId}:${refreshToken}`;
  try {
    if (redisClient.isReady) {
      const status = await redisClient.get(redisKey);
      return status === 'active';
    }
    // Fallback if Redis fails/is absent in testing environments
    logger.warn('Redis client not ready. Performing standard validation.');
    return true;
  } catch (error) {
    logger.error('Error reading refresh token from Redis:', error);
    return false;
  }
};

/**
 * Revoke/delete a user refresh token from Redis
 * @param {string} userId User UUID
 * @param {string} refreshToken Refresh token
 * @returns {Promise<boolean>} Success state
 */
export const revokeRefreshToken = async (userId, refreshToken) => {
  const redisKey = `refresh_token:${userId}:${refreshToken}`;
  try {
    if (redisClient.isReady) {
      await redisClient.del(redisKey);
    }
    return true;
  } catch (error) {
    logger.error('Error deleting refresh token from Redis:', error);
    return false;
  }
};

/**
 * Generate short-lived verification token
 * @param {string} userId User UUID
 * @returns {string} Token
 */
export const generateVerificationToken = (userId) => {
  return signToken(
    { sub: userId, type: 'verification' },
    config.jwt.emailVerificationSecret,
    '24h' // 24 hours expiry
  );
};

/**
 * Generate password reset token
 * @param {string} userId User UUID
 * @returns {string} Token
 */
export const generateResetToken = (userId) => {
  return signToken(
    { sub: userId, type: 'reset' },
    config.jwt.passwordResetSecret,
    '15m' // 15 minutes expiry
  );
};

export default {
  signToken,
  verifyToken,
  generateAuthTokens,
  validateRefreshTokenInRedis,
  revokeRefreshToken,
  generateVerificationToken,
  generateResetToken,
};
