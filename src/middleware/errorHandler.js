import logger from '../utils/logger.js';
import ApiResponse from '../utils/apiResponse.js';
import config from '../config/env.js';

/**
 * Express error handling middleware
 */
export const errorHandler = (err, req, res, next) => {
  // If response headers have already been sent, delegate to default express error handler
  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  // Log error using Winston
  logger.error(`${statusCode} - ${message} - ${req.originalUrl} - ${req.method} - IP: ${req.ip} - Stack: ${err.stack || ''}`);

  // In production, keep error details generic to avoid leaking server internals
  const errorDetails = config.env === 'development' || config.env === 'test'
    ? { 
        stack: err.stack,
        details: err.details || null 
      }
    : null;

  return ApiResponse.error(res, message, statusCode, errorDetails);
};

export default errorHandler;
