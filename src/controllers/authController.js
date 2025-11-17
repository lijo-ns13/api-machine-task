const pool = require('../config/database');
const logger = require('../config/logger');
const { verifyGoogleToken } = require('../utils/googleAuth');
const { generateApiKey, hashApiKey, getKeyPrefix } = require('../utils/apiKeyGenerator');

/**
 * Register a new app and generate API key
 * POST /api/auth/register
 */
async function registerApp(req, res) {
  try {
    const { idToken, appName, domain } = req.body;

    if (!idToken || !appName) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'idToken and appName are required',
      });
    }

    // Verify Google token
    const googleUser = await verifyGoogleToken(idToken);

    // Check if app with same name already exists for this user
    const existingApp = await pool.query(
      'SELECT id FROM apps WHERE google_user_id = $1 AND name = $2',
      [googleUser.userId, appName]
    );

    if (existingApp.rows.length > 0) {
      return res.status(409).json({
        error: 'Conflict',
        message: 'An app with this name already exists for your account',
      });
    }

    // Create app
    const appResult = await pool.query(
      'INSERT INTO apps (name, domain, google_user_id, google_email) VALUES ($1, $2, $3, $4) RETURNING id, name, domain, created_at',
      [appName, domain || null, googleUser.userId, googleUser.email]
    );

    const app = appResult.rows[0];

    // Generate API key
    const apiKey = generateApiKey();
    const keyHash = await hashApiKey(apiKey);
    const keyPrefix = getKeyPrefix(apiKey);

    // Calculate expiry date (default: 365 days)
    const expiryDays = parseInt(process.env.API_KEY_EXPIRY_DAYS) || 365;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiryDays);

    // Store API key
    await pool.query(
      'INSERT INTO api_keys (app_id, key_hash, key_prefix, expires_at) VALUES ($1, $2, $3, $4)',
      [app.id, keyHash, keyPrefix, expiresAt]
    );

    logger.info(`New app registered: ${appName} by user ${googleUser.email}`);

    res.status(201).json({
      message: 'App registered successfully',
      app: {
        id: app.id,
        name: app.name,
        domain: app.domain,
        created_at: app.created_at,
      },
      apiKey: apiKey, // Only returned once during registration
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    logger.error('Registration error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message || 'Failed to register app',
    });
  }
}

/**
 * Get API key for a registered app
 * GET /api/auth/api-key
 */
async function getApiKey(req, res) {
  try {
    const { idToken, appId } = req.body;

    if (!idToken || !appId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'idToken and appId are required',
      });
    }

    // Verify Google token
    const googleUser = await verifyGoogleToken(idToken);

    // Verify app ownership
    const appResult = await pool.query(
      'SELECT id, name FROM apps WHERE id = $1 AND google_user_id = $2',
      [appId, googleUser.userId]
    );

    if (appResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'App not found or you do not have access to it',
      });
    }

    // Get active API keys for this app
    const keysResult = await pool.query(
      `SELECT id, key_prefix, expires_at, created_at, is_active 
       FROM api_keys 
       WHERE app_id = $1 AND is_active = true 
       ORDER BY created_at DESC`,
      [appId]
    );

    if (keysResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'No active API keys found for this app',
      });
    }

    res.json({
      app: {
        id: appResult.rows[0].id,
        name: appResult.rows[0].name,
      },
      apiKeys: keysResult.rows.map((key) => ({
        id: key.id,
        keyPrefix: `${key.key_prefix}...`,
        expiresAt: key.expires_at,
        created_at: key.created_at,
        isActive: key.is_active,
      })),
      message: 'API keys are only shown once during registration. If you lost your key, please revoke and regenerate.',
    });
  } catch (error) {
    logger.error('Get API key error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message || 'Failed to retrieve API key',
    });
  }
}

/**
 * Revoke API key
 * POST /api/auth/revoke
 */
async function revokeApiKey(req, res) {
  try {
    const { idToken, keyId } = req.body;

    if (!idToken || !keyId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'idToken and keyId are required',
      });
    }

    // Verify Google token
    const googleUser = await verifyGoogleToken(idToken);

    // Verify key ownership through app
    const keyResult = await pool.query(
      `SELECT ak.id, ak.app_id, a.google_user_id 
       FROM api_keys ak
       JOIN apps a ON ak.app_id = a.id
       WHERE ak.id = $1 AND a.google_user_id = $2`,
      [keyId, googleUser.userId]
    );

    if (keyResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'API key not found or you do not have access to it',
      });
    }

    // Revoke the key
    await pool.query(
      'UPDATE api_keys SET is_active = false, revoked_at = NOW() WHERE id = $1',
      [keyId]
    );

    logger.info(`API key revoked: ${keyId} by user ${googleUser.email}`);

    res.json({
      message: 'API key revoked successfully',
      keyId: keyId,
    });
  } catch (error) {
    logger.error('Revoke API key error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message || 'Failed to revoke API key',
    });
  }
}

/**
 * Regenerate API key (revoke old and create new)
 * POST /api/auth/regenerate
 */
async function regenerateApiKey(req, res) {
  try {
    const { idToken, appId } = req.body;

    if (!idToken || !appId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'idToken and appId are required',
      });
    }

    // Verify Google token
    const googleUser = await verifyGoogleToken(idToken);

    // Verify app ownership
    const appResult = await pool.query(
      'SELECT id, name FROM apps WHERE id = $1 AND google_user_id = $2',
      [appId, googleUser.userId]
    );

    if (appResult.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'App not found or you do not have access to it',
      });
    }

    // Revoke all existing keys for this app
    await pool.query(
      'UPDATE api_keys SET is_active = false, revoked_at = NOW() WHERE app_id = $1 AND is_active = true',
      [appId]
    );

    // Generate new API key
    const apiKey = generateApiKey();
    const keyHash = await hashApiKey(apiKey);
    const keyPrefix = getKeyPrefix(apiKey);

    // Calculate expiry date
    const expiryDays = parseInt(process.env.API_KEY_EXPIRY_DAYS) || 365;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiryDays);

    // Store new API key
    const keyResult = await pool.query(
      'INSERT INTO api_keys (app_id, key_hash, key_prefix, expires_at) VALUES ($1, $2, $3, $4) RETURNING id',
      [appId, keyHash, keyPrefix, expiresAt]
    );

    logger.info(`API key regenerated for app: ${appId} by user ${googleUser.email}`);

    res.json({
      message: 'API key regenerated successfully',
      apiKey: apiKey, // Only returned once during regeneration
      expiresAt: expiresAt.toISOString(),
    });
  } catch (error) {
    logger.error('Regenerate API key error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: error.message || 'Failed to regenerate API key',
    });
  }
}

module.exports = {
  registerApp,
  getApiKey,
  revokeApiKey,
  regenerateApiKey,
};

