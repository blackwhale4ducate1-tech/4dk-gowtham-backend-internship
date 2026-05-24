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

// Import app dynamically
const appModule = await import('../app.js');
const app = appModule.default;
const dbMock = await import('../config/db.js');
const redisMock = await import('../config/redis.js');
const tokenServiceModule = await import('../services/tokenService.js');
const tokenService = tokenServiceModule.default;
const supertestModule = await import('supertest');
const request = supertestModule.default;

describe('User Profile Endpoints API Tests', () => {
  let accessToken;
  const mockUserId = 'user-uuid-9999';

  beforeEach(async () => {
    jest.clearAllMocks();
    // Sign a fresh access token for each test
    accessToken = tokenService.signToken(
      { sub: mockUserId, type: 'access' },
      (await import('../config/env.js')).default.jwt.accessSecret,
      '15m'
    );
  });

  describe('GET /api/users/me', () => {
    it('should return user profile for authenticated user', async () => {
      // Mock db findById for authentication middleware
      dbMock.query.mockResolvedValueOnce({
        rows: [{
          id: mockUserId,
          email: 'jane@example.com',
          name: 'Jane Doe',
          avatar: 'https://example.com/avatar.png',
          is_verified: true,
        }],
      });

      const response = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe('jane@example.com');
      expect(response.body.data.user.name).toBe('Jane Doe');
      expect(dbMock.query).toHaveBeenCalledTimes(1);
    });

    it('should block request with missing authorization header', async () => {
      const response = await request(app)
        .get('/api/users/me');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Missing or invalid token');
    });

    it('should block request with expired token', async () => {
      const expiredToken = tokenService.signToken(
        { sub: mockUserId, type: 'access' },
        (await import('../config/env.js')).default.jwt.accessSecret,
        '-1s' // expired
      );

      const response = await request(app)
        .get('/api/users/me')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('expired');
    });
  });

  describe('PATCH /api/users/me', () => {
    it('should update name successfully', async () => {
      // Mock db lookup for auth
      dbMock.query.mockResolvedValueOnce({
        rows: [{ id: mockUserId, email: 'jane@example.com', name: 'Jane Doe' }],
      });
      // Mock db update profile
      dbMock.query.mockResolvedValueOnce({
        rows: [{ id: mockUserId, email: 'jane@example.com', name: 'Jane Updated', avatar: 'https://new-avatar.png' }],
      });

      const response = await request(app)
        .patch('/api/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({
          name: 'Jane Updated',
          avatar: 'https://new-avatar.png',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.name).toBe('Jane Updated');
    });

    it('should fail if no update parameters are sent', async () => {
      // Mock db lookup for auth
      dbMock.query.mockResolvedValueOnce({
        rows: [{ id: mockUserId, email: 'jane@example.com', name: 'Jane Doe' }],
      });

      const response = await request(app)
        .patch('/api/users/me')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({}); // empty body

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('DELETE /api/users/me', () => {
    it('should soft delete account successfully', async () => {
      // Mock db lookup for auth
      dbMock.query.mockResolvedValueOnce({
        rows: [{ id: mockUserId, email: 'jane@example.com', name: 'Jane Doe' }],
      });
      // Mock db soft delete query
      dbMock.query.mockResolvedValueOnce({
        rows: [{ id: mockUserId, email: 'jane@example.com', deleted_at: new Date() }],
      });

      // Mock redis keys listing and deleting
      redisMock.default.keys.mockResolvedValueOnce([`refresh_token:${mockUserId}:testtoken`]);
      redisMock.default.del.mockResolvedValueOnce(1);

      const response = await request(app)
        .delete('/api/users/me')
        .set('Authorization', `Bearer ${accessToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('deactivated successfully');
    });
  });
});
