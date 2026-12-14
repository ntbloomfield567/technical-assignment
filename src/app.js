const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const { rateLimit } = require('express-rate-limit');
const { logger } = require('./lib/logger');
const { getSafeErrorDetails } = require('./lib/safe-error-details');
const { createCandidateRouter } = require('./routes/candidate');
const { createAdminRouter } = require('./routes/admin');
const { adminUiAuth } = require('./middleware/admin-auth');

function createApp({ database, config }) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'none'"]
      }
    },
    crossOriginEmbedderPolicy: false
  }));
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use(cookieParser(config.auth.cookieSecret));

  app.use('/api', rateLimit({
    windowMs: 60 * 1000,
    limit: 120,
    standardHeaders: 'draft-8',
    legacyHeaders: false
  }));

  app.get('/api/health', async (req, res, next) => {
    try {
      const healthy = await database.isHealthy();
      res.status(healthy ? 200 : 503).json({
        status: healthy ? 'ok' : 'degraded',
        timestamp: new Date().toISOString()
      });
    } catch (error) {
      next(error);
    }
  });

  app.use('/api/candidate', createCandidateRouter({ database, config }));
  app.use('/api/admin', createAdminRouter({ database, config }));

  const protectAdminUi = adminUiAuth({ database, config });
  app.get('/admin', protectAdminUi, (req, res) => {
    res.redirect('/admin/index.html');
  });
  app.get('/admin/index.html', protectAdminUi, (req, res) => {
    res.sendFile(path.resolve(__dirname, '../admin/index.html'));
  });
  app.get('/admin/result.html', protectAdminUi, (req, res) => {
    res.sendFile(path.resolve(__dirname, '../admin/result.html'));
  });
  app.use('/', express.static(path.resolve(__dirname, '../public')));
  app.use('/admin', express.static(path.resolve(__dirname, '../admin')));

  app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
  });

  app.use((error, req, res, next) => {
    logger.error(
      'Unhandled application error',
      getSafeErrorDetails(error, 'request_processing')
    );
    const status = error.status || 500;
    res.status(status).json({
      error: status >= 500 ? 'Internal server error' : error.message
    });
  });

  return app;
}

module.exports = { createApp };
