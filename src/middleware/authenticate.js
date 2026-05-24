import tokenService from '../services/tokenService.js';
import userModel from '../models/user.model.js';
import config from '../config/env.js';
import ApiResponse from '../utils/apiResponse.js';

/**
 * Authentication middleware that verifies bearer JWT access token
 */
export const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return ApiResponse.error(res, 'Unauthorized: Missing or invalid token format. Use Bearer <token>', 401);
    }

    const token = authHeader.split(' ')[1];

    let decoded;
    try {
      decoded = tokenService.verifyToken(token, config.jwt.accessSecret);
    } catch (err) {
      if (err.name === 'TokenExpiredError') {
        return ApiResponse.error(res, 'Unauthorized: Access token has expired', 401);
      }
      return ApiResponse.error(res, 'Unauthorized: Invalid access token', 401);
    }

    // Ensure it's an access token (not verification or reset token)
    if (decoded.type !== 'access') {
      return ApiResponse.error(res, 'Unauthorized: Invalid token type', 401);
    }

    const user = await userModel.findById(decoded.sub);
    if (!user) {
      return ApiResponse.error(res, 'Unauthorized: User not found or account deactivated', 401);
    }

    // Attach user to request
    req.user = user;
    return next();
  } catch (error) {
    return next(error);
  }
};

export default authenticate;
