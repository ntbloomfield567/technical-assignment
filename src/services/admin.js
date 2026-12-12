const { formatDbDate, parseDbDate } = require('../lib/time');

function first(rows) {
  return Array.isArray(rows) ? rows[0] : null;
}

function number(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function getDashboard(database) {
  const [candidateRows, sessionRows, resultRows, roleRows, experienceRows] = await Promise.all([
    database.query('SELECT COUNT(*) AS count FROM candidates'),
    database.query(
      `SELECT
         COUNT(*) AS total,
         SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) AS pending,
         SUM(CASE WHEN status IN ('submitted', 'expired') THEN 1 ELSE 0 END) AS completed
       FROM exam_sessions`
    ),
    database.query(
      `SELECT COUNT(*) AS count,
              COALESCE(AVG(obtained_marks), 0) AS average_score,
              COALESCE(MAX(obtained_marks), 0) AS highest_score,
              COALESCE(MIN(obtained_marks), 0) AS lowest_score,
              COALESCE(AVG(percentage), 0) AS average_percentage
       FROM results`
    ),
    database.query(
      `SELECT c.job_role, COUNT(*) AS count,
              COALESCE(AVG(r.percentage), 0) AS average_percentage
       FROM results r
       JOIN candidates c ON c.id = r.candidate_id
       GROUP BY c.job_role
       ORDER BY c.job_role ASC`
    ),
    database.query(
      `SELECT c.job_experience, COUNT(*) AS count,
              COALESCE(AVG(r.percentage), 0) AS average_percentage
       FROM results r
       JOIN candidates c ON c.id = r.candidate_id
       GROUP BY c.job_experience
       ORDER BY c.job_experience ASC`
    )
  ]);

  const thirtyDaysAgo = formatDbDate(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
  const [submissionRows, resultDetailRows] = await Promise.all([
    database.query(
      `SELECT DATE(submitted_at) AS date, COUNT(*) AS count
       FROM results
       WHERE submitted_at >= ?
       GROUP BY DATE(submitted_at)
       ORDER BY date ASC`,
      [thirtyDaysAgo]
    ),
    database.query(
      `SELECT percentage FROM results ORDER BY submitted_at ASC`
    )
  ]);

  const distribution = [
    { label: '0-20%', count: 0 },
    { label: '21-40%', count: 0 },
    { label: '41-60%', count: 0 },
    { label: '61-80%', count: 0 },
    { label: '81-100%', count: 0 }
  ];
  for (const row of resultDetailRows) {
    const percentage = number(row.percentage);
    const index = percentage <= 20 ? 0 :
      percentage <= 40 ? 1 :
        percentage <= 60 ? 2 :
          percentage <= 80 ? 3 : 4;
    distribution[index].count += 1;
  }

  const session = first(sessionRows);
  const result = first(resultRows);
  return {
    totals: {
      candidates: number(first(candidateRows)?.count),
      testsStarted: number(session?.total),
      testsCompleted: number(session?.completed),
      testsPending: number(session?.pending),
      averageScore: number(result?.average_score),
      highestScore: number(result?.highest_score),
      lowestScore: number(result?.lowest_score),
      averagePercentage: number(result?.average_percentage)
    },
    charts: {
      submissionsOverTime: submissionRows.map(row => ({
        date: row.date,
        count: number(row.count)
      })),
      scoreDistribution: distribution,
      jobRolePerformance: roleRows.map(row => ({
        label: row.job_role,
        count: number(row.count),
        averagePercentage: number(row.average_percentage)
      })),
      jobExperiencePerformance: experienceRows.map(row => ({
        label: row.job_experience,
        count: number(row.count),
        averagePercentage: number(row.average_percentage)
      })),
      completedVsPending: [
        { label: 'Completed', count: number(session?.completed) },
        { label: 'Pending', count: number(session?.pending) }
      ]
    }
  };
}

function buildResultFilters(filters) {
  const clauses = [];
  const params = [];

  if (filters.search) {
    clauses.push('c.name LIKE ?');
    params.push(`%${filters.search}%`);
  }
  if (filters.jobRole) {
    clauses.push('c.job_role = ?');
    params.push(filters.jobRole);
  }
  if (filters.jobExperience) {
    clauses.push('c.job_experience = ?');
    params.push(filters.jobExperience);
  }
  if (filters.status) {
    clauses.push('s.status = ?');
    params.push(filters.status);
  }
  if (filters.dateFrom) {
    clauses.push('r.submitted_at >= ?');
    params.push(filters.dateFrom);
  }
  if (filters.dateTo) {
    clauses.push('r.submitted_at < ?');
    params.push(filters.dateTo);
  }

  return {
    where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '',
    params
  };
}

const sortColumns = {
  name: 'c.name',
  jobRole: 'c.job_role',
  jobExperience: 'c.job_experience',
  obtainedMarks: 'r.obtained_marks',
  percentage: 'r.percentage',
  submittedAt: 'r.submitted_at'
};

async function getResultRows(database, filters, page = 1, limit = 20) {
  const built = buildResultFilters(filters);
  const orderColumn = sortColumns[filters.sort] || sortColumns.submittedAt;
  const direction = filters.direction === 'asc' ? 'ASC' : 'DESC';
  const offset = (page - 1) * limit;

  const baseSelect = `
    SELECT s.id AS session_id, c.name, c.job_role, c.job_experience,
           s.status, r.total_marks, r.obtained_marks, r.percentage,
           r.submitted_at
    FROM exam_sessions s
    JOIN candidates c ON c.id = s.candidate_id
    LEFT JOIN results r ON r.session_id = s.id
    ${built.where}
    ORDER BY ${orderColumn} ${direction}
  `;
  const rows = await database.query(
    `${baseSelect} LIMIT ? OFFSET ?`,
    [...built.params, limit, offset]
  );
  const countRows = await database.query(
    `SELECT COUNT(*) AS count
     FROM exam_sessions s
     JOIN candidates c ON c.id = s.candidate_id
     LEFT JOIN results r ON r.session_id = s.id
     ${built.where}`,
    built.params
  );

  return {
    rows: rows.map(row => ({
      sessionId: Number(row.session_id),
      name: row.name,
      jobRole: row.job_role,
      jobExperience: row.job_experience,
      status: row.status,
      totalMarks: row.total_marks === null ? null : Number(row.total_marks),
      obtainedMarks: row.obtained_marks === null ? null : Number(row.obtained_marks),
      percentage: row.percentage === null ? null : Number(row.percentage),
      submittedAt: row.submitted_at ? parseDbDate(row.submitted_at) : null
    })),
    total: number(first(countRows)?.count),
    page,
    limit
  };
}

async function getResultDetails(database, sessionId) {
  const sessionRows = await database.query(
    `SELECT s.id AS session_id, s.start_time, s.deadline, s.end_time,
            s.status, s.submitted_at,
            c.name, c.job_role, c.job_experience
     FROM exam_sessions s
     JOIN candidates c ON c.id = s.candidate_id
     WHERE s.id = ?`,
    [sessionId]
  );
  const session = first(sessionRows);
  if (!session) {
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
            ca.selected_answer, ca.is_correct
     FROM questions q
     LEFT JOIN candidate_answers ca
       ON ca.question_id = q.id AND ca.session_id = ?
     ORDER BY q.id ASC`,
    [sessionId]
  );

  const startTime = parseDbDate(session.start_time);
  const submittedAt = parseDbDate(result.submitted_at);
  return {
    candidate: {
      name: session.name,
      jobRole: session.job_role,
      jobExperience: session.job_experience
    },
    session: {
      sessionId: Number(session.session_id),
      startTime,
      deadline: parseDbDate(session.deadline),
      endTime: session.end_time ? parseDbDate(session.end_time) : null,
      submittedAt,
      status: session.status,
      timeTakenSeconds: Math.max(0, Math.round((submittedAt - startTime) / 1000))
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
      submittedAt
    },
    answers: answerRows.map(row => ({
      questionId: Number(row.question_id),
      question: row.question_text,
      options: [row.option_a, row.option_b, row.option_c, row.option_d],
      selectedAnswer: row.selected_answer || null,
      correctAnswer: row.correct_answer,
      isCorrect: row.is_correct === null ? null : Boolean(row.is_correct),
      explanation: row.explanation
    }))
  };
}

module.exports = {
  getDashboard,
  getResultRows,
  getResultDetails
};
