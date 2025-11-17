const crypto = require('crypto');
const bcrypt = require('bcryptjs');

/**
 * Generate a secure API key
 * Format: ak_live_<random-32-chars>
 */
function generateApiKey() {
  const randomBytes = crypto.randomBytes(16).toString('hex');
  return `ak_live_${randomBytes}`;
}

/**
 * Hash API key for storage
 */
async function hashApiKey(apiKey) {
  return await bcrypt.hash(apiKey, 10);
}

/**
 * Get key prefix for identification
 */
function getKeyPrefix(apiKey) {
  return apiKey.substring(0, 20); // First 20 characters
}

module.exports = {
  generateApiKey,
  hashApiKey,
  getKeyPrefix,
};

