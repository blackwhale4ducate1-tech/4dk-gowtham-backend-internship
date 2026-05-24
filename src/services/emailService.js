import config from '../config/env.js';
import logger from '../utils/logger.js';

/**
 * Mock email sender that logs HTML content to the console
 * @param {string} to Destination email
 * @param {string} subject Email subject
 * @param {string} text Plain text content
 * @param {string} html HTML content
 */
const sendMockEmail = async (to, subject, text, html) => {
  logger.info('-----------------------------------------');
  logger.info(`[Email Service] Mock Email Sent!`);
  logger.info(`To:      ${to}`);
  logger.info(`Subject: ${subject}`);
  logger.info(`Text:    ${text}`);
  logger.info('-----------------------------------------');
  return true;
};

/**
 * Send email verification link
 * @param {string} to Email address
 * @param {string} token Verification token
 */
export const sendVerificationEmail = async (to, token) => {
  const verificationUrl = `${config.appUrl}/api/auth/verify-email?token=${token}`;
  const subject = 'Verify your email address';
  const text = `Hello! Please verify your email by opening the following link: ${verificationUrl}`;
  const html = `
    <div style="font-family: Arial, sans-serif; padding: 20px;">
      <h2>Email Verification Required</h2>
      <p>Thank you for registering. Please click the link below to verify your email address:</p>
      <a href="${verificationUrl}" style="padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px;">Verify Email</a>
      <p style="margin-top: 20px;">If the button above does not work, copy and paste this URL into your browser:</p>
      <p>${verificationUrl}</p>
    </div>
  `;
  return sendMockEmail(to, subject, text, html);
};

/**
 * Send password reset link
 * @param {string} to Email address
 * @param {string} token Password reset token
 */
export const sendPasswordResetEmail = async (to, token) => {
  const resetUrl = `${config.appUrl}/api/auth/reset-password?token=${token}`;
  const subject = 'Password Reset Request';
  const text = `Hello! You requested a password reset. Please click this link to reset your password: ${resetUrl}`;
  const html = `
    <div style="font-family: Arial, sans-serif; padding: 20px;">
      <h2>Password Reset Request</h2>
      <p>We received a request to reset your password. Click the link below to set a new password. This link is valid for 15 minutes.</p>
      <a href="${resetUrl}" style="padding: 10px 20px; background-color: #dc3545; color: white; text-decoration: none; border-radius: 5px;">Reset Password</a>
      <p style="margin-top: 20px;">If you did not request a password reset, please ignore this email.</p>
      <p>${resetUrl}</p>
    </div>
  `;
  return sendMockEmail(to, subject, text, html);
};

export default {
  sendVerificationEmail,
  sendPasswordResetEmail,
};
