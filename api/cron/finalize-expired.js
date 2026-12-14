const crypto = require('node:crypto');
const { logger } = require('../../src/lib/logger');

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
      logger.error('Expired session cron failed', error);
      return res.status(500).json({ error: 'Cron processing failed' });
    }
  };
}

const handler = createCronHandler({
  getDatabase: async () => {
    const { getDatabase } = require('../../src/runtime');
    return getDatabase();
  },
  finalizeExpiredSessions: async database => {
    const { finalizeExpiredSessions } = require('../../src/services/exam');
    return finalizeExpiredSessions(database);
  },
  cronSecret: process.env.CRON_SECRET || ''
});

module.exports = handler;
module.exports.createCronHandler = createCronHandler;
