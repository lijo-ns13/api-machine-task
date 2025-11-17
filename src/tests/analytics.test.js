const request = require('supertest');
const app = require('../server');
const pool = require('../config/database');
const { generateApiKey, hashApiKey, getKeyPrefix } = require('../utils/apiKeyGenerator');

// Mock Google Auth
jest.mock('../utils/googleAuth', () => ({
  verifyGoogleToken: jest.fn().mockResolvedValue({
    userId: 'google-user-123',
    email: 'test@example.com',
    name: 'Test User',
  }),
}));

describe('Analytics Endpoints', () => {
  let testAppId;
  let testApiKey;

  beforeAll(async () => {
    // Create test app and API key
    const appResult = await pool.query(
      'INSERT INTO apps (name, google_user_id, google_email) VALUES ($1, $2, $3) RETURNING id',
      ['Test Analytics App', 'google-user-123', 'test@example.com']
    );
    testAppId = appResult.rows[0].id;

    testApiKey = generateApiKey();
    const keyHash = await hashApiKey(testApiKey);
    const keyPrefix = getKeyPrefix(testApiKey);

    await pool.query(
      'INSERT INTO api_keys (app_id, key_hash, key_prefix) VALUES ($1, $2, $3)',
      [testAppId, keyHash, keyPrefix]
    );
  });

  afterAll(async () => {
    // Clean up
    await pool.query('DELETE FROM events WHERE app_id = $1', [testAppId]);
    await pool.query('DELETE FROM api_keys WHERE app_id = $1', [testAppId]);
    await pool.query('DELETE FROM apps WHERE id = $1', [testAppId]);
    await pool.end();
  });

  describe('POST /api/analytics/collect', () => {
    it('should collect an event successfully', async () => {
      const response = await request(app)
        .post('/api/analytics/collect')
        .set('X-API-Key', testApiKey)
        .send({
          event: 'test_click',
          url: 'https://example.com/page',
          referrer: 'https://google.com',
          device: 'mobile',
          userId: 'user123',
          metadata: {
            browser: 'Chrome',
            os: 'Android',
          },
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('eventId');
    });

    it('should return 401 without API key', async () => {
      const response = await request(app)
        .post('/api/analytics/collect')
        .send({
          event: 'test_click',
        });

      expect(response.status).toBe(401);
    });

    it('should return 400 if event is missing', async () => {
      const response = await request(app)
        .post('/api/analytics/collect')
        .set('X-API-Key', testApiKey)
        .send({
          url: 'https://example.com/page',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/analytics/event-summary', () => {
    it('should return event summary', async () => {
      // First collect some events
      await request(app)
        .post('/api/analytics/collect')
        .set('X-API-Key', testApiKey)
        .send({
          event: 'login_click',
          device: 'mobile',
          userId: 'user1',
        });

      await request(app)
        .post('/api/analytics/collect')
        .set('X-API-Key', testApiKey)
        .send({
          event: 'login_click',
          device: 'desktop',
          userId: 'user2',
        });

      const response = await request(app)
        .get('/api/analytics/event-summary')
        .set('X-API-Key', testApiKey)
        .query({ event: 'login_click' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('event', 'login_click');
      expect(response.body).toHaveProperty('count');
      expect(response.body).toHaveProperty('uniqueUsers');
      expect(response.body).toHaveProperty('deviceData');
    });
  });

  describe('GET /api/analytics/user-stats', () => {
    it('should return user statistics', async () => {
      const response = await request(app)
        .get('/api/analytics/user-stats')
        .set('X-API-Key', testApiKey)
        .query({ userId: 'user1' });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('userId', 'user1');
      expect(response.body).toHaveProperty('totalEvents');
      expect(response.body).toHaveProperty('deviceDetails');
    });

    it('should return 404 for non-existent user', async () => {
      const response = await request(app)
        .get('/api/analytics/user-stats')
        .set('X-API-Key', testApiKey)
        .query({ userId: 'nonexistent' });

      expect(response.status).toBe(404);
    });
  });
});

