import ApiResponse from '../utils/apiResponse.js';

/**
 * Middleware to restrict access to verified users only
 */
export const requireVerified = (req, res, next) => {
  if (!req.user) {
    return ApiResponse.error(res, 'Unauthorized', 401);
  }
  if (!req.user.is_verified) {
    return ApiResponse.error(res, 'Forbidden: Email address is not verified', 403);
  }
  return next();
};

export default {
  requireVerified,
};
