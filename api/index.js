const { logger } = require('../src/lib/logger');

function createHandler(getApp) {
  let appPromise = null;

  return async function handler(req, res) {
    try {
      if (!appPromise) {
        appPromise = Promise.resolve()
          .then(getApp)
          .catch(error => {
            appPromise = null;
            throw error;
          });
      }
      const app = await appPromise;
      return app(req, res);
    } catch (error) {
      logger.error('Vercel application initialization failed', error);
      if (res.headersSent) {
        return;
      }
      res.status(500).json({ error: 'Service unavailable' });
    }
  };
}

const handler = createHandler(async () => {
  const { getApp } = require('../src/runtime');
  return getApp();
});

module.exports = handler;
module.exports.createHandler = createHandler;
