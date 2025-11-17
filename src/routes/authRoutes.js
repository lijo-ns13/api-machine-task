const express = require('express');
const router = express.Router();
const {
  registerApp,
  getApiKey,
  revokeApiKey,
  regenerateApiKey,
} = require('../controllers/authController');
const { authLimiter } = require('../middleware/rateLimiter');

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register a new app and generate API key
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - idToken
 *               - appName
 *             properties:
 *               idToken:
 *                 type: string
 *                 description: Google ID token
 *               appName:
 *                 type: string
 *                 description: Name of the app/website
 *               domain:
 *                 type: string
 *                 description: Domain of the app (optional)
 *     responses:
 *       201:
 *         description: App registered successfully
 *       400:
 *         description: Bad request
 *       409:
 *         description: App name already exists
 */
router.post('/register', authLimiter, registerApp);

/**
 * @swagger
 * /api/auth/api-key:
 *   post:
 *     summary: Get API key for a registered app
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - idToken
 *               - appId
 *             properties:
 *               idToken:
 *                 type: string
 *               appId:
 *                 type: string
 *     responses:
 *       200:
 *         description: API key retrieved
 *       404:
 *         description: App or API key not found
 */
router.post('/api-key', authLimiter, getApiKey);

/**
 * @swagger
 * /api/auth/revoke:
 *   post:
 *     summary: Revoke an API key
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - idToken
 *               - keyId
 *             properties:
 *               idToken:
 *                 type: string
 *               keyId:
 *                 type: string
 *     responses:
 *       200:
 *         description: API key revoked successfully
 *       404:
 *         description: API key not found
 */
router.post('/revoke', authLimiter, revokeApiKey);

/**
 * @swagger
 * /api/auth/regenerate:
 *   post:
 *     summary: Regenerate API key for an app
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - idToken
 *               - appId
 *             properties:
 *               idToken:
 *                 type: string
 *               appId:
 *                 type: string
 *     responses:
 *       200:
 *         description: API key regenerated successfully
 *       404:
 *         description: App not found
 */
router.post('/regenerate', authLimiter, regenerateApiKey);

module.exports = router;

