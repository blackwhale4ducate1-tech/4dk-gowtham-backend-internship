import db from '../config/db.js';

/**
 * Create a new user in the database
 * @param {object} params User creation params
 * @param {string} params.email User email
 * @param {string} params.password Hashed password
 * @param {string} params.name User display name
 * @param {string} [params.avatar] Avatar URL
 * @returns {Promise<object>} Created user record (excluding password)
 */
export const createUser = async ({ email, password, name, avatar = null }) => {
  const queryText = `
    INSERT INTO users (email, password, name, avatar, is_verified)
    VALUES ($1, $2, $3, $4, FALSE)
    RETURNING id, email, name, avatar, is_verified, created_at, updated_at;
  `;
  const values = [email.toLowerCase().trim(), password, name.trim(), avatar];
  const { rows } = await db.query(queryText, values);
  return rows[0];
};

/**
 * Find user by email (only active users)
 * Note: includes password field for login verification
 * @param {string} email User email
 * @returns {Promise<object|undefined>} User database object
 */
export const findByEmail = async (email) => {
  const queryText = `
    SELECT id, email, password, name, avatar, is_verified, created_at, updated_at
    FROM users
    WHERE email = $1 AND deleted_at IS NULL;
  `;
  const { rows } = await db.query(queryText, [email.toLowerCase().trim()]);
  return rows[0];
};

/**
 * Find user by id (only active users)
 * @param {string} id User UUID
 * @returns {Promise<object|undefined>} User record (excluding password)
 */
export const findById = async (id) => {
  const queryText = `
    SELECT id, email, name, avatar, is_verified, created_at, updated_at
    FROM users
    WHERE id = $1 AND deleted_at IS NULL;
  `;
  const { rows } = await db.query(queryText, [id]);
  return rows[0];
};

/**
 * Update user details (only active users)
 * @param {string} id User UUID
 * @param {object} updates Update parameters
 * @param {string} [updates.name] Updated name
 * @param {string} [updates.avatar] Updated avatar URL
 * @returns {Promise<object|undefined>} Updated user record
 */
export const updateUser = async (id, { name, avatar }) => {
  const queryText = `
    UPDATE users
    SET name = COALESCE($2, name),
        avatar = COALESCE($3, avatar),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = $1 AND deleted_at IS NULL
    RETURNING id, email, name, avatar, is_verified, created_at, updated_at;
  `;
  const { rows } = await db.query(queryText, [id, name ? name.trim() : null, avatar]);
  return rows[0];
};

/**
 * Mark user email as verified (only active users)
 * @param {string} id User UUID
 * @returns {Promise<object|undefined>} Verified user record
 */
export const verifyEmail = async (id) => {
  const queryText = `
    UPDATE users
    SET is_verified = TRUE,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = $1 AND deleted_at IS NULL
    RETURNING id, email, name, avatar, is_verified, created_at, updated_at;
  `;
  const { rows } = await db.query(queryText, [id]);
  return rows[0];
};

/**
 * Soft-delete a user profile by setting deleted_at to current timestamp
 * @param {string} id User UUID
 * @returns {Promise<object|undefined>} Deleted user details
 */
export const softDeleteUser = async (id) => {
  const queryText = `
    UPDATE users
    SET deleted_at = CURRENT_TIMESTAMP,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = $1 AND deleted_at IS NULL
    RETURNING id, email, name, deleted_at;
  `;
  const { rows } = await db.query(queryText, [id]);
  return rows[0];
};

/**
 * Update user's password (only active users)
 * @param {string} id User UUID
 * @param {string} password Hashed password
 * @returns {Promise<boolean>} Success status
 */
export const updatePassword = async (id, password) => {
  const queryText = `
    UPDATE users
    SET password = $2,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = $1 AND deleted_at IS NULL;
  `;
  await db.query(queryText, [id, password]);
  return true;
};

export default {
  createUser,
  findByEmail,
  findById,
  updateUser,
  verifyEmail,
  softDeleteUser,
  updatePassword,
};
