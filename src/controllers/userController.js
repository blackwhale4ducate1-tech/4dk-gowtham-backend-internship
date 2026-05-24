import userModel from '../models/user.model.js';
import ApiResponse from '../utils/apiResponse.js';
import redisClient from '../config/redis.js';
import logger from '../utils/logger.js';
import Joi from 'joi';

/**
 * Validation schemas for profile update
 */
export const updateProfileSchema = {
  body: Joi.object().keys({
    name: Joi.string().min(2).max(50).optional(),
    avatar: Joi.string().uri().allow(null, '').optional(),
  }).min(1), // require at least one update parameter
};

/**
 * Get current user profile
 */
export const getMe = async (req, res, next) => {
  try {
    return ApiResponse.success(res, 'User profile retrieved successfully.', {
      user: req.user,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Update current user profile
 */
export const updateMe = async (req, res, next) => {
  try {
    const { name, avatar } = req.body;
    const updatedUser = await userModel.updateUser(req.user.id, { name, avatar });
    
    if (!updatedUser) {
      return ApiResponse.error(res, 'User profile not found or deactivated.', 404);
    }

    return ApiResponse.success(res, 'Profile updated successfully.', {
      user: updatedUser,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Soft-delete current user profile
 */
export const deleteMe = async (req, res, next) => {
  try {
    const userId = req.user.id;

    // Execute soft delete in database
    await userModel.softDeleteUser(userId);

    // Revoke all active sessions (refresh tokens) from Redis
    try {
      if (redisClient.isReady) {
        const pattern = `refresh_token:${userId}:*`;
        const keys = await redisClient.keys(pattern);
        if (keys.length > 0) {
          await redisClient.del(keys);
        }
      }
    } catch (err) {
      logger.error(`Failed to delete active sessions in Redis for deactivated user ${userId}:`, err);
    }

    // Clear client-side HTTP-only cookie
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
    });

    return ApiResponse.success(res, 'Account has been deactivated successfully.');
  } catch (error) {
    return next(error);
  }
};

export default {
  getMe,
  updateMe,
  deleteMe,
};
