const crypto = require('node:crypto');
const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');
const { csrfProtection, adminAuth } = require('../middleware/admin-auth');
const { getDashboard, getResultRows, getResultDetails } = require('../services/admin');
const { createCsv } = require('../lib/csv');

function createAdminRouter({ database, config }) {
  const router = express.Router();
  const csrfCookieName = 'admin_csrf';
  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many login attempts. Try again later.' }
  });

  router.get('/csrf', (req, res) => {
    const token = crypto.randomBytes(32).toString('hex');
    res.cookie(csrfCookieName, token, {
      signed: true,
      httpOnly: true,
      sameSite: 'strict',
      secure: config.nodeEnv === 'production',
      maxAge: 24 * 60 * 60 * 1000
    });
    res.json({ csrfToken: token });
  });

  router.post(
    '/login',
    loginLimiter,
    csrfProtection({ auth: { adminCsrfCookieName: csrfCookieName } }),
    async (req, res, next) => {
      try {
        const username = String(req.body.username || '').trim();
        const password = String(req.body.password || '');
        if (!username || !password) {
          return res.status(400).json({ error: 'Username and password are required' });
        }

        const rows = await database.query(
          'SELECT id, username, password_hash FROM admin_users WHERE username = ?',
          [username]
        );
        const admin = rows[0];
        if (!admin || !(await bcrypt.compare(password, admin.password_hash))) {
          return res.status(401).json({ error: 'Invalid username or password' });
        }

        await database.query(
          'UPDATE admin_users SET last_login = CURRENT_TIMESTAMP WHERE id = ?',
          [admin.id]
        );
        const token = jwt.sign(
          { kind: 'admin', adminId: Number(admin.id) },
          config.auth.jwtSecret,
          { expiresIn: '8h' }
        );
        res.cookie(config.auth.adminCookieName, token, {
          signed: true,
          httpOnly: true,
          sameSite: 'strict',
          secure: config.nodeEnv === 'production',
          maxAge: 8 * 60 * 60 * 1000
        });
        res.json({ authenticated: true, username: admin.username });
      } catch (error) {
        next(error);
      }
    }
  );

  router.use(adminAuth({ database, config }));

  router.post('/logout', csrfProtection({ auth: { adminCsrfCookieName: csrfCookieName } }), (req, res) => {
    res.clearCookie(config.auth.adminCookieName);
    res.clearCookie(csrfCookieName);
    res.json({ authenticated: false });
  });

  router.get('/me', (req, res) => {
    res.json({ authenticated: true, username: req.admin.username });
  });

  router.get('/dashboard', async (req, res, next) => {
    try {
      res.json(await getDashboard(database));
    } catch (error) {
      next(error);
    }
  });

  router.get('/results', async (req, res, next) => {
    try {
      const page = Math.max(1, Number(req.query.page || 1));
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
      const filters = {
        search: String(req.query.search || '').trim(),
        jobRole: String(req.query.jobRole || '').trim(),
        jobExperience: String(req.query.jobExperience || '').trim(),
        status: String(req.query.status || '').trim(),
        dateFrom: String(req.query.dateFrom || '').trim(),
        dateTo: String(req.query.dateTo || '').trim(),
        sort: String(req.query.sort || 'submittedAt'),
        direction: String(req.query.direction || 'desc').toLowerCase()
      };
      res.json(await getResultRows(database, filters, page, limit));
    } catch (error) {
      next(error);
    }
  });

  router.get('/results/:sessionId', async (req, res, next) => {
    try {
      const sessionId = Number(req.params.sessionId);
      if (!Number.isInteger(sessionId) || sessionId <= 0) {
        return res.status(400).json({ error: 'Invalid session id' });
      }
      const details = await getResultDetails(database, sessionId);
      if (!details) {
        return res.status(404).json({ error: 'Completed result not found' });
      }
      res.json(details);
    } catch (error) {
      next(error);
    }
  });

  router.get('/export.csv', async (req, res, next) => {
    try {
      const filters = {
        search: String(req.query.search || '').trim(),
        jobRole: String(req.query.jobRole || '').trim(),
        jobExperience: String(req.query.jobExperience || '').trim(),
        status: String(req.query.status || '').trim(),
        dateFrom: String(req.query.dateFrom || '').trim(),
        dateTo: String(req.query.dateTo || '').trim(),
        sort: String(req.query.sort || 'submittedAt'),
        direction: String(req.query.direction || 'desc').toLowerCase()
      };
      const data = await getResultRows(database, filters, 1, 10000);
      const csv = createCsv(data.rows, [
        { label: 'Session ID', key: 'sessionId' },
        { label: 'Name', key: 'name' },
        { label: 'Job Role', key: 'jobRole' },
        { label: 'Job Experience', key: 'jobExperience' },
        { label: 'Status', key: 'status' },
        { label: 'Total Marks', key: 'totalMarks' },
        { label: 'Obtained Marks', key: 'obtainedMarks' },
        { label: 'Percentage', key: 'percentage' },
        { label: 'Submitted At', key: 'submittedAt' }
      ]);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="assessment-results.csv"');
      res.send(csv);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = { createAdminRouter };
