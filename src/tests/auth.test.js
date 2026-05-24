import { jest } from '@jest/globals';

// Mock DB and Redis modules for ESM
const mockQuery = jest.fn();

jest.unstable_mockModule('../config/db.js', () => {
  return {
    default: {
      query: mockQuery,
      initDb: jest.fn(),
    },
    query: mockQuery,
    initDb: jest.fn(),
  };
});

jest.unstable_mockModule('../config/redis.js', () => {
  const mockClient = {
    connect: jest.fn(),
    on: jest.fn(),
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    keys: jest.fn(),
    isReady: true,
  };
  return {
    default: mockClient,
    connectRedis: jest.fn(),
  };
});

// Import app and the mocked modules dynamically
const appModule = await import('../app.js');
const app = appModule.default;
const dbMock = await import('../config/db.js');
const redisMock = await import('../config/redis.js');
const supertestModule = await import('supertest');
const request = supertestModule.default;

describe('Authentication Endpoints API Tests', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new user successfully and return 201', async () => {
      // Mock db: findByEmail returns empty (not registered)
      dbMock.query.mockResolvedValueOnce({ rows: [] });
      // Mock db: createUser returns user object
      dbMock.query.mockResolvedValueOnce({
        rows: [{
          id: 'user-uuid-1234',
          email: 'test@example.com',
          name: 'Test User',
          avatar: null,
          is_verified: false,
          created_at: new Date(),
          updated_at: new Date(),
        }],
      });

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'Password123!',
          name: 'Test User',
        });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe('test@example.com');
      expect(dbMock.query).toHaveBeenCalledTimes(2);
    });

    it('should fail registration if email already exists', async () => {
      // Mock db: findByEmail returns existing user
      dbMock.query.mockResolvedValueOnce({
        rows: [{ id: '1', email: 'test@example.com' }],
      });

      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: 'Password123!',
          name: 'Test User',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('already registered');
    });

    it('should fail validation with weak password', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          email: 'test@example.com',
          password: '123',
          name: 'Test User',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Validation failed');
    });
  });

  describe('GET /api/auth/verify-email', () => {
    it('should verify email successfully with valid token', async () => {
      // First we need to generate a valid verification token to test with
      const tokenServiceModule = await import('../services/tokenService.js');
      const token = tokenServiceModule.default.generateVerificationToken('user-uuid-1234');

      // Mock user lookup by id
      dbMock.query.mockResolvedValueOnce({
        rows: [{ id: 'user-uuid-1234', email: 'test@example.com', is_verified: false }],
      });
      // Mock user verification save
      dbMock.query.mockResolvedValueOnce({
        rows: [{ id: 'user-uuid-1234', email: 'test@example.com', is_verified: true }],
      });

      const response = await request(app)
        .get(`/api/auth/verify-email?token=${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.is_verified).toBe(true);
    });

    it('should return 400 for invalid/expired token', async () => {
      const response = await request(app)
        .get('/api/auth/verify-email?token=invalid-token-value');

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Invalid or expired');
    });
  });

  describe('POST /api/auth/login', () => {
    it('should login successfully and return access token + cookie', async () => {
      const passwordHelperModule = await import('../utils/passwordHelper.js');
      const hashedPassword = await passwordHelperModule.default.hashPassword('Password123!');

      // Mock db lookup
      dbMock.query.mockResolvedValueOnce({
        rows: [{
          id: 'user-uuid-1234',
          email: 'test@example.com',
          password: hashedPassword,
          name: 'Test User',
          is_verified: true,
        }],
      });

      // Mock redis token set
      redisMock.default.set.mockResolvedValueOnce('OK');

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'Password123!',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.accessToken).toBeDefined();
      expect(response.headers['set-cookie']).toBeDefined();
    });

    it('should reject login for invalid credentials', async () => {
      // Mock db lookup (user not found)
      dbMock.query.mockResolvedValueOnce({ rows: [] });

      const response = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'test@example.com',
          password: 'Password123!',
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('should refresh access token using valid refresh token', async () => {
      const tokenServiceModule = await import('../services/tokenService.js');
      const tokens = await tokenServiceModule.default.generateAuthTokens('user-uuid-1234');

      // Mock Redis validate check
      redisMock.default.get.mockResolvedValueOnce('active');
      // Mock User lookup in database
      dbMock.query.mockResolvedValueOnce({
        rows: [{ id: 'user-uuid-1234', email: 'test@example.com', name: 'Test User' }],
      });

      const response = await request(app)
        .post('/api/auth/refresh')
        .set('Cookie', [`refreshToken=${tokens.refreshToken}`]);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.accessToken).toBeDefined();
    });
  });

  describe('POST /api/auth/logout', () => {
    it('should clear refresh token and exit successfully', async () => {
      const response = await request(app)
        .post('/api/auth/logout')
        .set('Cookie', ['refreshToken=some-token-value']);

      expect(response.status).toBe(200);
      expect(response.headers['set-cookie'][0]).toContain('refreshToken=;');
    });
  });
});
