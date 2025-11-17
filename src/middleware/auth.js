const bcrypt = require('bcryptjs');
const pool = require('../config/database');
const logger = require('../config/logger');

/**
 * Middleware to authenticate API key from header
 */
async function authenticateApiKey(req, res, next) {
  try {
    const apiKey = req.headers['x-api-key'] || req.headers['authorization']?.replace('Bearer ', '');

    if (!apiKey) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'API key is required. Please provide it in X-API-Key header or Authorization header.',
      });
    }

    // Get all active API keys and check if any matches
    const result = await pool.query(
      `SELECT ak.*, a.id as app_id, a.name as app_name, a.google_user_id 
       FROM api_keys ak
       JOIN apps a ON ak.app_id = a.id
       WHERE ak.is_active = true 
       AND (ak.expires_at IS NULL OR ak.expires_at > NOW())`
    );

    let authenticated = false;
    let appId = null;
    let appName = null;
    let googleUserId = null;

    for (const keyRecord of result.rows) {
      // Check if the provided key matches (starts with prefix and matches hash)
      if (apiKey.startsWith(keyRecord.key_prefix)) {
        const isValid = await bcrypt.compare(apiKey, keyRecord.key_hash);
        if (isValid) {
          authenticated = true;
          appId = keyRecord.app_id;
          appName = keyRecord.app_name;
          googleUserId = keyRecord.google_user_id;
          break;
        }
      }
    }

    if (!authenticated) {
      logger.warn(`Failed API key authentication attempt from IP: ${req.ip}`);
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Invalid or expired API key',
      });
    }

    // Attach app info to request
    req.appId = appId;
    req.appName = appName;
    req.googleUserId = googleUserId;

    next();
  } catch (error) {
    logger.error('Authentication error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Authentication failed',
    });
  }
}

module.exports = {
  authenticateApiKey,
};

