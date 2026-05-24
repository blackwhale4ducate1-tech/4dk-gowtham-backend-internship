import bcrypt from 'bcrypt';

const SALT_ROUNDS = 12;

/**
 * Hash plain text password using bcrypt
 * @param {string} password Plain text password
 * @returns {Promise<string>} Hashed password
 */
export const hashPassword = async (password) => {
  return await bcrypt.hash(password, SALT_ROUNDS);
};

/**
 * Compare plain text password against bcrypt hash
 * @param {string} password Plain text password
 * @param {string} hash Hashed password
 * @returns {Promise<boolean>} Match boolean result
 */
export const comparePassword = async (password, hash) => {
  return await bcrypt.compare(password, hash);
};

export default {
  hashPassword,
  comparePassword,
};
