const express = require('express');
const router = express.Router();
const {
  collectEvent,
  getEventSummary,
  getUserStats,
} = require('../controllers/analyticsController');
const { authenticateApiKey } = require('../middleware/auth');
const {
  eventCollectionLimiter,
  analyticsLimiter,
} = require('../middleware/rateLimiter');

/**
 * @swagger
 * /api/analytics/collect:
 *   post:
 *     summary: Submit analytics event
 *     tags: [Analytics]
 *     security:
 *       - ApiKeyAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - event
 *             properties:
 *               event:
 *                 type: string
 *                 example: login_form_cta_click
 *               url:
 *                 type: string
 *                 example: https://example.com/page
 *               referrer:
 *                 type: string
 *                 example: https://google.com
 *               device:
 *                 type: string
 *                 enum: [mobile, desktop, tablet]
 *               ipAddress:
 *                 type: string
 *               timestamp:
 *                 type: string
 *                 format: date-time
 *               userId:
 *                 type: string
 *               metadata:
 *                 type: object
 *                 properties:
 *                   browser:
 *                     type: string
 *                   os:
 *                     type: string
 *                   screenSize:
 *                     type: string
 *     responses:
 *       201:
 *         description: Event collected successfully
 *       401:
 *         description: Unauthorized
 */
router.post('/collect', authenticateApiKey, eventCollectionLimiter, collectEvent);

/**
 * @swagger
 * /api/analytics/event-summary:
 *   get:
 *     summary: Get event summary analytics
 *     tags: [Analytics]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: event
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: startDate
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: endDate
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: app_id
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Event summary retrieved
 *       401:
 *         description: Unauthorized
 */
router.get('/event-summary', authenticateApiKey, analyticsLimiter, getEventSummary);

/**
 * @swagger
 * /api/analytics/user-stats:
 *   get:
 *     summary: Get user statistics
 *     tags: [Analytics]
 *     security:
 *       - ApiKeyAuth: []
 *     parameters:
 *       - in: query
 *         name: userId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: User statistics retrieved
 *       401:
 *         description: Unauthorized
 *       404:
 *         description: User not found
 */
router.get('/user-stats', authenticateApiKey, analyticsLimiter, getUserStats);

module.exports = router;

