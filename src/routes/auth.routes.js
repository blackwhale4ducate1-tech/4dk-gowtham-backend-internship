import { Router } from 'express';
import authController, {
  registerSchema,
  verifyEmailSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
} from '../controllers/authController.js';
import validate from '../middleware/validate.js';
import { loginRateLimiter } from '../middleware/rateLimiter.js';

const router = Router();

// Registration
router.post('/register', validate(registerSchema), authController.register);

// Email Verification
router.get('/verify-email', validate(verifyEmailSchema), authController.verifyEmail);

// Login (protected by login attempts rate limiting)
router.post('/login', loginRateLimiter, validate(loginSchema), authController.login);

// Token Refresh
router.post('/refresh', authController.refresh);

// Logout
router.post('/logout', authController.logout);

// Forgot Password
router.post('/forgot-password', validate(forgotPasswordSchema), authController.forgotPassword);

// Reset Password
router.post('/reset-password', validate(resetPasswordSchema), authController.resetPassword);

export default router;
