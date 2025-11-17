const pool = require('../config/database');
const redis = require('../config/redis');
const isRedisReady = require('../config/redis').isRedisReady;
const logger = require('../config/logger');
const { parseUserAgent } = require('../utils/userAgentParser');

/**
 * Collect analytics event
 * POST /api/analytics/collect
 */
async function collectEvent(req, res) {
  try {
    const {
      event,
      url,
      referrer,
      device,
      ipAddress,
      timestamp,
      userId,
      metadata = {},
    } = req.body;

    if (!event) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Event type is required',
      });
    }

    const appId = req.appId;
    const userAgent = req.headers['user-agent'] || '';
    const clientIp = ipAddress || req.ip || req.connection.remoteAddress;

    // Parse user agent
    const userAgentInfo = parseUserAgent(userAgent);
    const browser = metadata.browser || userAgentInfo.browser;
    const os = metadata.os || userAgentInfo.os;
    const screenSize = metadata.screenSize || null;

    // Insert event into database
    const result = await pool.query(
      `INSERT INTO events (
        app_id, event_type, url, referrer, device, ip_address, 
        user_id, user_agent, browser, os, screen_size, metadata, timestamp
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING id`,
      [
        appId,
        event,
        url || null,
        referrer || null,
        device || null,
        clientIp,
        userId || null,
        userAgent,
        browser,
        os,
        screenSize,
        JSON.stringify(metadata),
        timestamp ? new Date(timestamp) : new Date(),
      ]
    );

    // Invalidate relevant cache keys
    try {
      if (isRedisReady()) {
        const cacheKeys = [
          `event_summary:${appId}:${event}`,
          `user_stats:${appId}:${userId || 'all'}`,
        ];
        for (const key of cacheKeys) {
          try {
            await redis.del(key);
          } catch (err) {
            logger.warn('Cache invalidation error:', err);
          }
        }
      }
    } catch (err) {
      logger.warn('Cache invalidation error:', err);
    }

    logger.info(`Event collected: ${event} for app ${appId}`);

    res.status(201).json({
      message: 'Event collected successfully',
      eventId: result.rows[0].id,
    });
  } catch (error) {
    logger.error('Event collection error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to collect event',
    });
  }
}

/**
 * Get event summary analytics
 * GET /api/analytics/event-summary
 */
async function getEventSummary(req, res) {
  try {
    const { event, startDate, endDate, app_id } = req.query;

    if (!event) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'Event type is required',
      });
    }

    // Determine app_id - use from query if provided, otherwise from authenticated request
    let targetAppId = app_id || req.appId;
    const googleUserId = req.googleUserId;

    // If app_id is provided, verify ownership
    if (app_id) {
      const appCheck = await pool.query(
        'SELECT id FROM apps WHERE id = $1 AND google_user_id = $2',
        [app_id, googleUserId]
      );

      if (appCheck.rows.length === 0) {
        return res.status(403).json({
          error: 'Forbidden',
          message: 'You do not have access to this app',
        });
      }
      targetAppId = app_id;
    }

    // Build cache key
    const cacheKey = `event_summary:${targetAppId}:${event}:${startDate || 'all'}:${endDate || 'all'}`;

    // Try to get from cache
    try {
      if (isRedisReady()) {
        const cached = await redis.get(cacheKey);
        if (cached) {
          return res.json(JSON.parse(cached));
        }
      }
    } catch (err) {
      logger.warn('Cache read error:', err);
    }

    // Build query
    let query = `
      SELECT 
        COUNT(*) as count,
        COUNT(DISTINCT user_id) as unique_users,
        COUNT(DISTINCT CASE WHEN device = 'mobile' THEN user_id END) as mobile_users,
        COUNT(DISTINCT CASE WHEN device = 'desktop' THEN user_id END) as desktop_users,
        COUNT(CASE WHEN device = 'mobile' THEN 1 END) as mobile_events,
        COUNT(CASE WHEN device = 'desktop' THEN 1 END) as desktop_events
      FROM events
      WHERE app_id = $1 AND event_type = $2
    `;

    const params = [targetAppId, event];
    let paramIndex = 3;

    if (startDate) {
      query += ` AND timestamp >= $${paramIndex}`;
      params.push(new Date(startDate));
      paramIndex++;
    }

    if (endDate) {
      query += ` AND timestamp <= $${paramIndex}`;
      params.push(new Date(endDate));
      paramIndex++;
    }

    const result = await pool.query(query, params);
    const stats = result.rows[0];

    const response = {
      event: event,
      count: parseInt(stats.count) || 0,
      uniqueUsers: parseInt(stats.unique_users) || 0,
      deviceData: {
        mobile: parseInt(stats.mobile_events) || 0,
        desktop: parseInt(stats.desktop_events) || 0,
      },
    };

    // Cache the result for 5 minutes
    try {
      if (isRedisReady()) {
        await redis.setEx(cacheKey, 300, JSON.stringify(response));
      }
    } catch (err) {
      logger.warn('Cache write error:', err);
    }

    res.json(response);
  } catch (error) {
    logger.error('Event summary error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve event summary',
    });
  }
}

/**
 * Get user statistics
 * GET /api/analytics/user-stats
 */
async function getUserStats(req, res) {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({
        error: 'Bad Request',
        message: 'userId is required',
      });
    }

    const appId = req.appId;

    // Build cache key
    const cacheKey = `user_stats:${appId}:${userId}`;

    // Try to get from cache
    try {
      if (isRedisReady()) {
        const cached = await redis.get(cacheKey);
        if (cached) {
          return res.json(JSON.parse(cached));
        }
      }
    } catch (err) {
      logger.warn('Cache read error:', err);
    }

    // Get user statistics
    const result = await pool.query(
      `SELECT 
        user_id,
        COUNT(*) as total_events,
        MAX(browser) as browser,
        MAX(os) as os,
        MAX(ip_address) as ip_address,
        MAX(timestamp) as last_event_time
      FROM events
      WHERE app_id = $1 AND user_id = $2
      GROUP BY user_id`,
      [appId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Not Found',
        message: 'No events found for this user',
      });
    }

    const stats = result.rows[0];

    // Get recent events
    const recentEvents = await pool.query(
      `SELECT event_type, url, timestamp, device
       FROM events
       WHERE app_id = $1 AND user_id = $2
       ORDER BY timestamp DESC
       LIMIT 10`,
      [appId, userId]
    );

    const response = {
      userId: stats.user_id,
      totalEvents: parseInt(stats.total_events) || 0,
      deviceDetails: {
        browser: stats.browser || 'Unknown',
        os: stats.os || 'Unknown',
      },
      ipAddress: stats.ip_address || null,
      lastEventTime: stats.last_event_time,
      recentEvents: recentEvents.rows.map((e) => ({
        event: e.event_type,
        url: e.url,
        device: e.device,
        timestamp: e.timestamp,
      })),
    };

    // Cache the result for 5 minutes
    try {
      if (isRedisReady()) {
        await redis.setEx(cacheKey, 300, JSON.stringify(response));
      }
    } catch (err) {
      logger.warn('Cache write error:', err);
    }

    res.json(response);
  } catch (error) {
    logger.error('User stats error:', error);
    res.status(500).json({
      error: 'Internal Server Error',
      message: 'Failed to retrieve user statistics',
    });
  }
}

module.exports = {
  collectEvent,
  getEventSummary,
  getUserStats,
};

