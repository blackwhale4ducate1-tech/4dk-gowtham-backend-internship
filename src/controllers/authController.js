import userModel from '../models/user.model.js';
import tokenService from '../services/tokenService.js';
import emailService from '../services/emailService.js';
import passwordHelper from '../utils/passwordHelper.js';
import ApiResponse from '../utils/apiResponse.js';
import logger from '../utils/logger.js';
import config from '../config/env.js';
import redisClient from '../config/redis.js';
import Joi from 'joi';

/**
 * Validation Schemas using Joi
 */
export const registerSchema = {
  body: Joi.object().keys({
    email: Joi.string().email().required(),
    password: Joi.string().min(8).max(30).required()
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
      .message('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character.'),
    name: Joi.string().min(2).max(50).required(),
    avatar: Joi.string().uri().allow(null, '').optional(),
  }),
};

export const verifyEmailSchema = {
  query: Joi.object().keys({
    token: Joi.string().optional(),
  }),
  body: Joi.object().keys({
    token: Joi.string().optional(),
  }),
};

export const loginSchema = {
  body: Joi.object().keys({
    email: Joi.string().email().required(),
    password: Joi.string().required(),
  }),
};

export const forgotPasswordSchema = {
  body: Joi.object().keys({
    email: Joi.string().email().required(),
  }),
};

export const resetPasswordSchema = {
  query: Joi.object().keys({
    token: Joi.string().optional(),
  }),
  body: Joi.object().keys({
    token: Joi.string().optional(),
    password: Joi.string().min(8).max(30).required()
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/)
      .message('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character.'),
  }),
};

/**
 * Handle user registration
 */
export const register = async (req, res, next) => {
  try {
    const { email, password, name, avatar } = req.body;

    const existingUser = await userModel.findByEmail(email);
    if (existingUser) {
      return ApiResponse.error(res, 'Email is already registered.', 400);
    }

    const hashedPassword = await passwordHelper.hashPassword(password);
    const user = await userModel.createUser({
      email,
      password: hashedPassword,
      name,
      avatar: avatar || null,
    });

    const verificationToken = tokenService.generateVerificationToken(user.id);
    await emailService.sendVerificationEmail(user.email, verificationToken);

    return ApiResponse.success(res, 'User registered successfully. Please check your email to verify your account.', { user }, 201);
  } catch (error) {
    return next(error);
  }
};

/**
 * Handle email verification
 */
export const verifyEmail = async (req, res, next) => {
  try {
    const token = req.query.token || req.body.token;
    if (!token) {
      return ApiResponse.error(res, 'Email verification token is required.', 400);
    }

    let decoded;
    try {
      decoded = tokenService.verifyToken(token, config.jwt.emailVerificationSecret);
    } catch (err) {
      return ApiResponse.error(res, 'Invalid or expired email verification link.', 400);
    }

    if (decoded.type !== 'verification') {
      return ApiResponse.error(res, 'Invalid token purpose.', 400);
    }

    const user = await userModel.findById(decoded.sub);
    if (!user) {
      return ApiResponse.error(res, 'User account not found or deactivated.', 400);
    }

    if (user.is_verified) {
      return ApiResponse.success(res, 'Email already verified.', { user });
    }

    const verifiedUser = await userModel.verifyEmail(user.id);
    return ApiResponse.success(res, 'Email verified successfully.', { user: verifiedUser });
  } catch (error) {
    return next(error);
  }
};

/**
 * Handle user login
 */
export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await userModel.findByEmail(email);
    if (!user) {
      return ApiResponse.error(res, 'Invalid email or password.', 401);
    }

    const isMatch = await passwordHelper.comparePassword(password, user.password);
    if (!isMatch) {
      return ApiResponse.error(res, 'Invalid email or password.', 401);
    }

    const tokens = await tokenService.generateAuthTokens(user.id);

    // Set refresh token in HTTP-only cookie
    const isProduction = config.env === 'production';
    res.cookie('refreshToken', tokens.refreshToken, {
      httpOnly: true,
      secure: isProduction, // Send over HTTPS only in production
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
    });

    const userResponse = {
      id: user.id,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      is_verified: user.is_verified,
      created_at: user.created_at,
    };

    return ApiResponse.success(res, 'Logged in successfully.', {
      user: userResponse,
      accessToken: tokens.accessToken,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Refresh access token
 */
export const refresh = async (req, res, next) => {
  try {
    // Look in cookie first, fallback to body
    const refreshToken = req.cookies.refreshToken || req.body.refreshToken;
    if (!refreshToken) {
      return ApiResponse.error(res, 'Refresh token is missing.', 401);
    }

    let decoded;
    try {
      decoded = tokenService.verifyToken(refreshToken, config.jwt.refreshSecret);
    } catch (err) {
      return ApiResponse.error(res, 'Invalid or expired refresh token.', 401);
    }

    if (decoded.type !== 'refresh') {
      return ApiResponse.error(res, 'Invalid token purpose.', 401);
    }

    // Verify token exists in Redis whitelist
    const isValid = await tokenService.validateRefreshTokenInRedis(decoded.sub, refreshToken);
    if (!isValid) {
      return ApiResponse.error(res, 'Session has expired or token is revoked.', 401);
    }

    const user = await userModel.findById(decoded.sub);
    if (!user) {
      return ApiResponse.error(res, 'User profile not found or deactivated.', 401);
    }

    // Issue new access token
    const newAccessToken = tokenService.signToken(
      { sub: user.id, type: 'access' },
      config.jwt.accessSecret,
      config.jwt.accessExpiry
    );

    return ApiResponse.success(res, 'Access token refreshed successfully.', {
      accessToken: newAccessToken,
    });
  } catch (error) {
    return next(error);
  }
};

/**
 * Handle user logout
 */
export const logout = async (req, res, next) => {
  try {
    const refreshToken = req.cookies.refreshToken || req.body.refreshToken;
    if (refreshToken) {
      try {
        const decoded = tokenService.verifyToken(refreshToken, config.jwt.refreshSecret);
        await tokenService.revokeRefreshToken(decoded.sub, refreshToken);
      } catch (err) {
        // Suppress invalid tokens, we just want to clear cookie anyway
        logger.debug('Logout token validation skipped due to invalid token.');
      }
    }

    const isProduction = config.env === 'production';
    res.clearCookie('refreshToken', {
      httpOnly: true,
      secure: isProduction,
      sameSite: 'strict',
    });

    return ApiResponse.success(res, 'Logged out successfully.');
  } catch (error) {
    return next(error);
  }
};

/**
 * Trigger forgot password flow
 */
export const forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;

    const user = await userModel.findByEmail(email);
    // Security best practice: Do not disclose whether email exists
    if (!user) {
      logger.info(`Forgot password requested for non-existent email: ${email}`);
      return ApiResponse.success(res, 'If that email exists in our system, we have sent a password reset link.');
    }

    const resetToken = tokenService.generateResetToken(user.id);
    await emailService.sendPasswordResetEmail(user.email, resetToken);

    return ApiResponse.success(res, 'If that email exists in our system, we have sent a password reset link.');
  } catch (error) {
    return next(error);
  }
};

/**
 * Execute password reset
 */
export const resetPassword = async (req, res, next) => {
  try {
    const token = req.query.token || req.body.token;
    const { password } = req.body;
    if (!token) {
      return ApiResponse.error(res, 'Password reset token is required.', 400);
    }

    let decoded;
    try {
      decoded = tokenService.verifyToken(token, config.jwt.passwordResetSecret);
    } catch (err) {
      return ApiResponse.error(res, 'Invalid or expired password reset link.', 400);
    }

    if (decoded.type !== 'reset') {
      return ApiResponse.error(res, 'Invalid token purpose.', 400);
    }

    const user = await userModel.findById(decoded.sub);
    if (!user) {
      return ApiResponse.error(res, 'User account not found or deactivated.', 400);
    }

    const hashedPassword = await passwordHelper.hashPassword(password);
    
    // Custom database update for password
    await userModel.updatePassword(user.id, hashedPassword);
    
    // Revoke any refresh tokens from Redis for security
    try {
      if (redisClient.isReady) {
        const pattern = `refresh_token:${user.id}:*`;
        const keys = await redisClient.keys(pattern);
        if (keys.length > 0) {
          await redisClient.del(keys);
        }
      }
    } catch (err) {
      logger.error('Failed to revoke user tokens after password reset:', err);
    }

    return ApiResponse.success(res, 'Password has been reset successfully. You can now login with your new password.');
  } catch (error) {
    return next(error);
  }
};

export default {
  register,
  verifyEmail,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
};
