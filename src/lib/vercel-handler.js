const { logger } = require('./logger');
const { getSafeErrorDetails } = require('./safe-error-details');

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
      logger.error(
        'Vercel application initialization failed',
        getSafeErrorDetails(error, 'application_initialization')
      );
      if (res.headersSent) {
        return;
      }
      res.status(500).json({ error: 'Service unavailable' });
    }
  };
}

module.exports = { createHandler };
