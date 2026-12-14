const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');

function csrfProtection(config) {
  return (req, res, next) => {
    const cookieToken = req.signedCookies[config.auth.adminCsrfCookieName || 'admin_csrf'];
    const headerToken = req.get('x-csrf-token');
    if (!cookieToken || !headerToken) {
      return res.status(403).json({ error: 'CSRF token is missing' });
    }

    const cookieBuffer = Buffer.from(cookieToken);
    const headerBuffer = Buffer.from(headerToken);
    if (
      cookieBuffer.length !== headerBuffer.length ||
      !crypto.timingSafeEqual(cookieBuffer, headerBuffer)
    ) {
      return res.status(403).json({ error: 'CSRF token is invalid' });
    }
    next();
  };
}

function adminAuth({ database, config }) {
  return async (req, res, next) => {
    const token = req.signedCookies[config.auth.adminCookieName];
    if (!token) {
      return res.status(401).json({ error: 'Admin authentication is required' });
    }

    let payload;
    try {
      payload = jwt.verify(token, config.auth.jwtSecret);
    } catch (error) {
      return res.status(401).json({ error: 'Admin session is invalid or expired' });
    }

    if (payload.kind !== 'admin') {
      return res.status(401).json({ error: 'Invalid admin session' });
    }

    try {
      const rows = await database.query(
        'SELECT id, username FROM admin_users WHERE id = ?',
        [payload.adminId]
      );
      const admin = rows[0];
      if (!admin) {
        return res.status(401).json({ error: 'Admin account not found' });
      }
      req.admin = {
        id: Number(admin.id),
        username: admin.username
      };
      next();
    } catch (error) {
      next(error);
    }
  };
}

function adminUiAuth({ database, config }) {
  return async (req, res, next) => {
    const token = req.signedCookies[config.auth.adminCookieName];
    if (!token) {
      return res.redirect('/admin/login.html');
    }

    let payload;
    try {
      payload = jwt.verify(token, config.auth.jwtSecret);
    } catch (error) {
      return res.redirect('/admin/login.html');
    }

    if (payload.kind !== 'admin') {
      return res.redirect('/admin/login.html');
    }

    try {
      const rows = await database.query(
        'SELECT id FROM admin_users WHERE id = ?',
        [payload.adminId]
      );
      if (!rows[0]) {
        return res.redirect('/admin/login.html');
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = { csrfProtection, adminAuth, adminUiAuth };
