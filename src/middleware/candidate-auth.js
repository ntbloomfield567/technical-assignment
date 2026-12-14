const jwt = require('jsonwebtoken');
const {
  getCandidateSession,
  finalizeExpiredSessions
} = require('../services/exam');

function candidateAuth({ database, config }) {
  return async (req, res, next) => {
    const token = req.signedCookies[config.auth.candidateCookieName];
    if (!token) {
      return res.status(401).json({ error: 'Candidate session is missing' });
    }

    let payload;
    try {
      payload = jwt.verify(token, config.auth.jwtSecret);
    } catch (error) {
      return res.status(401).json({ error: 'Candidate session is invalid or expired' });
    }

    if (payload.kind !== 'candidate') {
      return res.status(401).json({ error: 'Invalid candidate session' });
    }

    try {
      await finalizeExpiredSessions(database);
      const session = await getCandidateSession(database, payload.sessionId);
      if (!session || session.candidateId !== payload.candidateId) {
        return res.status(401).json({ error: 'Candidate session is invalid' });
      }
      req.candidateSession = session;
      next();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = { candidateAuth };
