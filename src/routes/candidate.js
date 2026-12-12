const express = require('express');
const jwt = require('jsonwebtoken');
const { validateCandidateDetails, validateAnswer } = require('../lib/validation');
const {
  createCandidateSession,
  getPublicQuestions,
  getCandidateSession,
  getSavedAnswers,
  saveAnswers,
  finalizeSession,
  getCandidateResult
} = require('../services/exam');
const { candidateAuth } = require('../middleware/candidate-auth');

function createCandidateRouter({ database, config }) {
  const router = express.Router();

  router.post('/start', async (req, res, next) => {
    try {
      const validation = validateCandidateDetails(req.body || {});
      if (!validation.valid) {
        return res.status(400).json({
          error: 'Candidate details are invalid',
          fields: validation.errors
        });
      }

      const session = await createCandidateSession(database, validation.value);
      const token = jwt.sign(
        {
          kind: 'candidate',
          sessionId: session.sessionId,
          candidateId: session.candidateId
        },
        config.auth.jwtSecret,
        { expiresIn: '30m' }
      );

      res.cookie(config.auth.candidateCookieName, token, {
        signed: true,
        httpOnly: true,
        sameSite: 'strict',
        secure: config.nodeEnv === 'production',
        maxAge: 30 * 60 * 1000
      });

      const questions = await getPublicQuestions(database);
      res.status(201).json({
        sessionId: session.sessionId,
        deadline: session.deadline.toISOString(),
        serverTime: new Date().toISOString(),
        questions
      });
    } catch (error) {
      next(error);
    }
  });

  router.use(candidateAuth({ database, config }));

  router.get('/session', async (req, res, next) => {
    try {
      const session = req.candidateSession;
      const questions = await getPublicQuestions(database);
      const answers = session.status === 'in_progress'
        ? await getSavedAnswers(database, session.sessionId)
        : [];
      res.json({
        sessionId: session.sessionId,
        candidate: session.candidate,
        status: session.status,
        startTime: session.startTime.toISOString(),
        deadline: session.deadline.toISOString(),
        serverTime: new Date().toISOString(),
        questions,
        answers
      });
    } catch (error) {
      next(error);
    }
  });

  router.post('/answers', async (req, res, next) => {
    try {
      if (!Array.isArray(req.body.answers) || req.body.answers.length === 0) {
        return res.status(400).json({ error: 'Answers must be a non-empty array' });
      }
      if (!req.body.answers.every(validateAnswer)) {
        return res.status(400).json({ error: 'One or more answers are invalid' });
      }

      const normalized = req.body.answers.map(answer => ({
        questionId: Number(answer.questionId),
        selectedAnswer: String(answer.selectedAnswer).toUpperCase()
      }));
      const saved = await saveAnswers(
        database,
        req.candidateSession.sessionId,
        normalized
      );
      res.json({ saved: true, answers: saved });
    } catch (error) {
      next(error);
    }
  });

  router.post('/submit', async (req, res, next) => {
    try {
      const incoming = Array.isArray(req.body.answers) ? req.body.answers : null;
      if (incoming && !incoming.every(validateAnswer)) {
        return res.status(400).json({ error: 'One or more answers are invalid' });
      }
      const normalized = incoming
        ? incoming.map(answer => ({
          questionId: Number(answer.questionId),
          selectedAnswer: String(answer.selectedAnswer).toUpperCase()
        }))
        : null;

      const finalized = await finalizeSession(
        database,
        req.candidateSession.sessionId,
        new Date(),
        normalized
      );
      const result = await getCandidateResult(database, req.candidateSession.sessionId);
      res.json({
        submitted: true,
        alreadySubmitted: finalized.alreadySubmitted,
        result
      });
    } catch (error) {
      next(error);
    }
  });

  router.get('/result', async (req, res, next) => {
    try {
      const result = await getCandidateResult(database, req.candidateSession.sessionId);
      if (!result) {
        return res.status(409).json({ error: 'The examination has not been submitted' });
      }
      res.json(result);
    } catch (error) {
      next(error);
    }
  });

  return router;
}

module.exports = { createCandidateRouter };
