const request = require('supertest');
const app = require('../server');
const pool = require('../config/database');

// Mock Google Auth
jest.mock('../utils/googleAuth', () => ({
  verifyGoogleToken: jest.fn().mockResolvedValue({
    userId: 'google-user-123',
    email: 'test@example.com',
    name: 'Test User',
  }),
}));

describe('Auth Endpoints', () => {
  let testAppId;
  let testApiKey;

  beforeAll(async () => {
    // Clean up test data
    await pool.query('DELETE FROM events WHERE app_id IN (SELECT id FROM apps WHERE google_email = $1)', ['test@example.com']);
    await pool.query('DELETE FROM api_keys WHERE app_id IN (SELECT id FROM apps WHERE google_email = $1)', ['test@example.com']);
    await pool.query('DELETE FROM apps WHERE google_email = $1', ['test@example.com']);
  });

  afterAll(async () => {
    // Clean up test data
    await pool.query('DELETE FROM events WHERE app_id IN (SELECT id FROM apps WHERE google_email = $1)', ['test@example.com']);
    await pool.query('DELETE FROM api_keys WHERE app_id IN (SELECT id FROM apps WHERE google_email = $1)', ['test@example.com']);
    await pool.query('DELETE FROM apps WHERE google_email = $1', ['test@example.com']);
    await pool.end();
  });

  describe('POST /api/auth/register', () => {
    it('should register a new app and return API key', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          idToken: 'mock-google-token',
          appName: 'Test App',
          domain: 'test.com',
        });

      expect(response.status).toBe(201);
      expect(response.body).toHaveProperty('app');
      expect(response.body).toHaveProperty('apiKey');
      expect(response.body.app.name).toBe('Test App');
      expect(response.body.apiKey).toMatch(/^ak_live_/);

      testAppId = response.body.app.id;
      testApiKey = response.body.apiKey;
    });

    it('should return 409 if app name already exists', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          idToken: 'mock-google-token',
          appName: 'Test App',
        });

      expect(response.status).toBe(409);
    });

    it('should return 400 if required fields are missing', async () => {
      const response = await request(app)
        .post('/api/auth/register')
        .send({
          appName: 'Test App',
        });

      expect(response.status).toBe(400);
    });
  });

  describe('POST /api/auth/api-key', () => {
    it('should return API key info for registered app', async () => {
      const response = await request(app)
        .post('/api/auth/api-key')
        .send({
          idToken: 'mock-google-token',
          appId: testAppId,
        });

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('apiKeys');
    });
  });

  describe('POST /api/auth/revoke', () => {
    it('should revoke an API key', async () => {
      // First get the key ID
      const keyResponse = await request(app)
        .get('/api/auth/api-key')
        .send({
          idToken: 'mock-google-token',
          appId: testAppId,
        });

      const keyId = keyResponse.body.apiKeys[0].id;

      const response = await request(app)
        .post('/api/auth/revoke')
        .send({
          idToken: 'mock-google-token',
          keyId: keyId,
        });

      expect(response.status).toBe(200);
      expect(response.body.message).toContain('revoked');
    });
  });
});

