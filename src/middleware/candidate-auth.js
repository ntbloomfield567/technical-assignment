const jwt = require('jsonwebtoken');
const { getCandidateSession } = require('../services/exam');

function candidateAuth({ database, config }) {
  return async (req, res, next) => {
    const token = req.signedCookies[config.auth.candidateCookieName];
    if (!token) {
      return res.status(401).json({ error: 'Candidate session is missing' });
    }

    try {
      const payload = jwt.verify(token, config.auth.jwtSecret);
      if (payload.kind !== 'candidate') {
        return res.status(401).json({ error: 'Invalid candidate session' });
      }
      const session = await getCandidateSession(database, payload.sessionId);
      if (!session || session.candidateId !== payload.candidateId) {
        return res.status(401).json({ error: 'Candidate session is invalid' });
      }
      req.candidateSession = session;
      next();
    } catch (error) {
      return res.status(401).json({ error: 'Candidate session is invalid or expired' });
    }
  };
}

module.exports = { candidateAuth };
