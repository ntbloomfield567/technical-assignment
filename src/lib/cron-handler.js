const crypto = require('node:crypto');
const { logger } = require('./logger');
const { getSafeErrorDetails } = require('./safe-error-details');

function safeTokenEqual(left, right) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length &&
    crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function createCronHandler({ getDatabase, finalizeExpiredSessions, cronSecret }) {
  return async function handler(req, res) {
    if (!cronSecret) {
      return res.status(500).json({ error: 'Cron secret is not configured' });
    }

    const authorization = req.headers.authorization || '';
    const token = authorization.startsWith('Bearer ')
      ? authorization.slice(7)
      : '';
    if (!safeTokenEqual(token, cronSecret)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
      const database = await getDatabase();
      const finalized = await finalizeExpiredSessions(database);
      return res.status(200).json({
        finalized,
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      logger.error(
        'Expired session cron failed',
        getSafeErrorDetails(error, 'cron_processing')
      );
      return res.status(500).json({ error: 'Cron processing failed' });
    }
  };
}

module.exports = { createCronHandler };
