const redis = require('redis');
const logger = require('./logger');

const client = redis.createClient({
  socket: {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    reconnectStrategy: (retries) => {
      if (retries > 10) {
        logger.error('Redis max retry attempts reached');
        return new Error('Max retries reached');
      }
      return Math.min(retries * 100, 3000);
    },
  },
  password: process.env.REDIS_PASSWORD || undefined,
});

client.on('error', (err) => {
  logger.error('Redis Client Error:', err);
});

client.on('connect', () => {
  logger.info('Redis client connected');
});

client.on('ready', () => {
  logger.info('Redis client ready');
});

// Connect to Redis (with graceful handling if Redis is unavailable)
client.connect().catch((err) => {
  logger.warn('Redis connection error (continuing without cache):', err.message);
  // Application will continue to work without Redis, just without caching
});

// Helper function to check if Redis is ready
function isRedisReady() {
  try {
    return client.isReady || client.isOpen || false;
  } catch {
    return false;
  }
}

// Export both client and helper
module.exports = client;
module.exports.isRedisReady = isRedisReady;

