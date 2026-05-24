import pg from 'pg';
import config from './env.js';
import logger from '../utils/logger.js';

const { Pool } = pg;

const dbConfig = {
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
};

const pool = new Pool(dbConfig);

pool.on('connect', () => {
  logger.debug('Connected to the PostgreSQL database');
});

pool.on('error', (err) => {
  logger.error('Unexpected error on idle database client', err);
});

/**
 * Execute parameterized query
 * @param {string} text SQL Query
 * @param {array} [params] Query values
 */
export const query = (text, params) => {
  return pool.query(text, params);
};

/**
 * Initialize database schema
 */
export const initDb = async () => {
  try {
    // Attempt to connect to ensure config is correct
    const client = await pool.connect();
    client.release();

    // Setup extensions and tables
    await pool.query('CREATE EXTENSION IF NOT EXISTS "pgcrypto"');
    
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) NOT NULL,
        password VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        avatar VARCHAR(255),
        is_verified BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
        deleted_at TIMESTAMP WITH TIME ZONE
      );
    `);

    // Unique index on active accounts only (handles soft-deletes registration conflicts)
    await pool.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS idx_users_active_email ON users(email) WHERE deleted_at IS NULL;
    `);

    logger.info('PostgreSQL Database initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize PostgreSQL database:', error);
    // If in test environment, don't crash, tests will mock pg
    if (config.env !== 'test') {
      throw error;
    }
  }
};

export default {
  query,
  pool,
  initDb,
};
