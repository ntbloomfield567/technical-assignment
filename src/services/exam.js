const { formatDbDate, parseDbDate } = require('../lib/time');

const TEST_DURATION_MS = 25 * 60 * 1000;

function insertId(result) {
  return Number(result.insertId || result[0]?.insertId || 0);
}

function first(rows) {
  return Array.isArray(rows) ? rows[0] : null;
}

function publicQuestion(row) {
  return {
    id: Number(row.id),
    question: row.question_text,
    options: [row.option_a, row.option_b, row.option_c, row.option_d]
  };
}

async function createCandidateSession(database, details, now = new Date()) {
  const start = new Date(now);
  const deadline = new Date(start.getTime() + TEST_DURATION_MS);

  return database.transaction(async tx => {
    const candidateResult = await tx.query(
      'INSERT INTO candidates (name, job_role, job_experience) VALUES (?, ?, ?)',
      [details.name, details.jobRole, details.jobExperience]
    );
    const candidateId = insertId(candidateResult);

    const sessionResult = await tx.query(
      `INSERT INTO exam_sessions
        (candidate_id, start_time, deadline, status)
       VALUES (?, ?, ?, 'in_progress')`,
      [candidateId, formatDbDate(start), formatDbDate(deadline)]
    );
    const sessionId = insertId(sessionResult);

    return {
      candidateId,
      sessionId,
      startTime: start,
      deadline
    };
  });
}

async function getPublicQuestions(database) {
  const rows = await database.query(
    `SELECT id, question_text, option_a, option_b, option_c, option_d
     FROM questions
     ORDER BY id ASC`
  );
  return rows.map(publicQuestion);
}

async function getCandidateSession(database, sessionId) {
  const rows = await database.query(
    `SELECT s.id AS session_id, s.candidate_id, s.start_time, s.deadline,
            s.end_time, s.status, s.submitted_at,
            c.name, c.job_role, c.job_experience
     FROM exam_sessions s
     JOIN candidates c ON c.id = s.candidate_id
     WHERE s.id = ?`,
    [sessionId]
  );
  const row = first(rows);
  if (!row) {
    return null;
  }

  return {
    sessionId: Number(row.session_id),
    candidateId: Number(row.candidate_id),
    startTime: parseDbDate(row.start_time),
    deadline: parseDbDate(row.deadline),
    endTime: row.end_time ? parseDbDate(row.end_time) : null,
    status: row.status,
    submittedAt: row.submitted_at ? parseDbDate(row.submitted_at) : null,
    candidate: {
      name: row.name,
      jobRole: row.job_role,
      jobExperience: row.job_experience
    }
  };
}

async function getSavedAnswers(database, sessionId) {
  const rows = await database.query(
    `SELECT question_id, selected_answer
     FROM candidate_answers
     WHERE session_id = ?
     ORDER BY question_id ASC`,
    [sessionId]
  );
  return rows.map(row => ({
    questionId: Number(row.question_id),
    selectedAnswer: row.selected_answer
  }));
}

async function saveAnswers(database, sessionId, answers, now = new Date()) {
  const session = await getCandidateSession(database, sessionId);
  if (!session) {
    const error = new Error('Exam session not found');
    error.status = 404;
    throw error;
  }
  if (session.status !== 'in_progress') {
    const error = new Error('This examination has already been submitted');
    error.status = 409;
    throw error;
  }
  if (now.getTime() > session.deadline.getTime()) {
    const error = new Error('The examination deadline has passed');
    error.status = 410;
    throw error;
  }

  for (const answer of answers) {
    const questionRows = await database.query(
      'SELECT correct_answer FROM questions WHERE id = ?',
      [answer.questionId]
    );
    const question = first(questionRows);
    if (!question) {
      const error = new Error(`Question ${answer.questionId} was not found`);
      error.status = 400;
      throw error;
    }

    const selected = answer.selectedAnswer.toUpperCase();
    const isCorrect = selected === question.correct_answer ? 1 : 0;

    if (database.dialect === 'mysql') {
      await database.query(
        `INSERT INTO candidate_answers
          (session_id, question_id, selected_answer, is_correct)
         VALUES (?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
          selected_answer = VALUES(selected_answer),
          is_correct = VALUES(is_correct),
          updated_at = CURRENT_TIMESTAMP(3)`,
        [sessionId, answer.questionId, selected, isCorrect]
      );
    } else {
      await database.query(
        `INSERT INTO candidate_answers
          (session_id, question_id, selected_answer, is_correct)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(session_id, question_id) DO UPDATE SET
          selected_answer = excluded.selected_answer,
          is_correct = excluded.is_correct,
          updated_at = CURRENT_TIMESTAMP`,
        [sessionId, answer.questionId, selected, isCorrect]
      );
    }
  }

  return getSavedAnswers(database, sessionId);
}

async function finalizeSession(database, sessionId, now = new Date(), incomingAnswers = null) {
  return database.transaction(async tx => {
    const lockClause = database.dialect === 'mysql' ? ' FOR UPDATE' : '';
    const sessionRows = await tx.query(
      `SELECT s.id, s.candidate_id, s.deadline, s.status
       FROM exam_sessions s
       WHERE s.id = ?${lockClause}`,
      [sessionId]
    );
    const session = first(sessionRows);
    if (!session) {
      const error = new Error('Exam session not found');
      error.status = 404;
      throw error;
    }

    if (session.status === 'submitted' || session.status === 'expired') {
      const resultRows = await tx.query(
        'SELECT * FROM results WHERE session_id = ?',
        [sessionId]
      );
      const existing = first(resultRows);
      if (existing) {
        return { alreadySubmitted: true, result: existing };
      }
      const error = new Error('The examination is finalized but no result exists');
      error.status = 409;
      throw error;
    }

    const deadline = parseDbDate(session.deadline);
    const isLate = now.getTime() > deadline.getTime();
    const submissionStatus = isLate ? 'expired' : 'submitted';

    if (!isLate && Array.isArray(incomingAnswers)) {
      for (const answer of incomingAnswers) {
        const questionRows = await tx.query(
          'SELECT correct_answer FROM questions WHERE id = ?',
          [answer.questionId]
        );
        const question = first(questionRows);
        if (!question) {
          const error = new Error(`Question ${answer.questionId} was not found`);
          error.status = 400;
          throw error;
        }
        const selected = answer.selectedAnswer.toUpperCase();
        const isCorrect = selected === question.correct_answer ? 1 : 0;

        if (database.dialect === 'mysql') {
          await tx.query(
            `INSERT INTO candidate_answers
              (session_id, question_id, selected_answer, is_correct)
             VALUES (?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE
              selected_answer = VALUES(selected_answer),
              is_correct = VALUES(is_correct),
              updated_at = CURRENT_TIMESTAMP(3)`,
            [sessionId, answer.questionId, selected, isCorrect]
          );
        } else {
          await tx.query(
            `INSERT INTO candidate_answers
              (session_id, question_id, selected_answer, is_correct)
             VALUES (?, ?, ?, ?)
             ON CONFLICT(session_id, question_id) DO UPDATE SET
              selected_answer = excluded.selected_answer,
              is_correct = excluded.is_correct,
              updated_at = CURRENT_TIMESTAMP`,
            [sessionId, answer.questionId, selected, isCorrect]
          );
        }
      }
    }

    const totalRows = await tx.query('SELECT COUNT(*) AS total FROM questions');
    const countRows = await tx.query(
      `SELECT COUNT(*) AS attempted,
              COALESCE(SUM(is_correct), 0) AS correct
       FROM candidate_answers
       WHERE session_id = ?`,
      [sessionId]
    );
    const total = Number(first(totalRows)?.total || 0);
    const attempted = Number(first(countRows)?.attempted || 0);
    const correct = Number(first(countRows)?.correct || 0);
    const incorrect = attempted - correct;
    const unattempted = Math.max(0, total - attempted);
    const percentage = total > 0 ? (correct / total) * 100 : 0;
    const submittedAt = formatDbDate(now);

    await tx.query(
      `INSERT INTO results
        (candidate_id, session_id, total_questions, attempted_questions,
         correct_answers, incorrect_answers, unattempted_questions,
         obtained_marks, total_marks, percentage, submission_status, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        session.candidate_id,
        sessionId,
        total,
        attempted,
        correct,
        incorrect,
        unattempted,
        correct,
        total,
        percentage.toFixed(2),
        submissionStatus,
        submittedAt
      ]
    );

    await tx.query(
      `UPDATE exam_sessions
       SET status = ?, end_time = ?, submitted_at = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [submissionStatus === 'submitted' ? 'submitted' : 'expired', submittedAt, submittedAt, sessionId]
    );

    const resultRows = await tx.query(
      'SELECT * FROM results WHERE session_id = ?',
      [sessionId]
    );
    return { alreadySubmitted: false, result: first(resultRows) };
  });
}

async function getCandidateResult(database, sessionId) {
  const session = await getCandidateSession(database, sessionId);
  if (!session || (session.status !== 'submitted' && session.status !== 'expired')) {
    return null;
  }

  const resultRows = await database.query(
    'SELECT * FROM results WHERE session_id = ?',
    [sessionId]
  );
  const result = first(resultRows);
  if (!result) {
    return null;
  }

  const answerRows = await database.query(
    `SELECT q.id AS question_id, q.question_text, q.option_a, q.option_b,
            q.option_c, q.option_d, q.correct_answer, q.explanation,
            ca.selected_answer
     FROM questions q
     LEFT JOIN candidate_answers ca
       ON ca.question_id = q.id AND ca.session_id = ?
     ORDER BY q.id ASC`,
    [sessionId]
  );

  return {
    candidate: session.candidate,
    session: {
      sessionId: session.sessionId,
      startTime: session.startTime,
      deadline: session.deadline,
      endTime: session.endTime,
      submittedAt: session.submittedAt,
      status: session.status
    },
    result: {
      totalQuestions: Number(result.total_questions),
      attemptedQuestions: Number(result.attempted_questions),
      correctAnswers: Number(result.correct_answers),
      incorrectAnswers: Number(result.incorrect_answers),
      unattemptedQuestions: Number(result.unattempted_questions),
      obtainedMarks: Number(result.obtained_marks),
      totalMarks: Number(result.total_marks),
      percentage: Number(result.percentage),
      submissionStatus: result.submission_status,
      submittedAt: parseDbDate(result.submitted_at)
    },
    answers: answerRows.map(row => ({
      questionId: Number(row.question_id),
      question: row.question_text,
      options: [row.option_a, row.option_b, row.option_c, row.option_d],
      selectedAnswer: row.selected_answer || null,
      correctAnswer: row.correct_answer,
      explanation: row.explanation
    }))
  };
}

async function finalizeExpiredSessions(database, now = new Date()) {
  const rows = await database.query(
    `SELECT id FROM exam_sessions
     WHERE status = 'in_progress' AND deadline < ?`,
    [formatDbDate(now)]
  );
  let finalized = 0;
  for (const row of rows) {
    await finalizeSession(database, Number(row.id), now);
    finalized += 1;
  }
  return finalized;
}

module.exports = {
  TEST_DURATION_MS,
  createCandidateSession,
  getPublicQuestions,
  getCandidateSession,
  getSavedAnswers,
  saveAnswers,
  finalizeSession,
  getCandidateResult,
  finalizeExpiredSessions
};
