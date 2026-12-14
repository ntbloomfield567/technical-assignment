const { createCronHandler } = require('../../src/lib/cron-handler');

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
