const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const bcrypt = require('bcryptjs');
const request = require('supertest');
const { createDatabase } = require('../../src/db');
const { createApp } = require('../../src/app');
const { seedQuestions } = require('../../src/db/seed');
const { formatDbDate } = require('../../src/lib/time');

const config = {
  nodeEnv: 'test',
  trustedOrigins: [],
  auth: {
    jwtSecret: 'test-jwt-secret',
    cookieSecret: 'test-cookie-secret',
    adminCookieName: 'assessment_admin',
    candidateCookieName: 'assessment_candidate'
  }
};

async function buildTestApp() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'assessment-test-'));
  const database = await createDatabase({
    dialect: 'sqlite',
    sqlitePath: path.join(directory, 'assessment.sqlite')
  });
  const schema = fs.readFileSync(
    path.resolve(__dirname, '../../src/db/schema-sqlite.sql'),
    'utf8'
  );
  database.raw.exec(schema);
  await seedQuestions(database);
  const app = createApp({ database, config });

  return {
    app,
    database,
    directory,
    async cleanup() {
      await database.close();
      fs.rmSync(directory, { recursive: true, force: true });
    }
  };
}

test('candidate journey uses server-side questions, saving, scoring, and result storage', async () => {
  const testApp = await buildTestApp();
  const agent = request.agent(testApp.app);

  try {
    const health = await agent.get('/api/health').expect(200);
    assert.equal(health.body.status, 'ok');

    const start = await agent.post('/api/candidate/start')
      .send({
        name: 'Integration Candidate',
        jobRole: 'Electrical Technician',
        jobExperience: '1-2 years'
      })
      .expect(201);
    assert.equal(start.body.questions.length, 30);
    assert.deepEqual(Object.keys(start.body.questions[0]).sort(), ['id', 'options', 'question']);

    const session = await agent.get('/api/candidate/session').expect(200);
    assert.equal(session.body.status, 'in_progress');
    assert.equal(session.body.answers.length, 0);

    const answers = start.body.questions.map(question => ({
      questionId: question.id,
      selectedAnswer: 'A'
    }));
    const saved = await agent.post('/api/candidate/answers')
      .send({ answers })
      .expect(200);
    assert.equal(saved.body.answers.length, 30);

    const submitted = await agent.post('/api/candidate/submit')
      .send({ answers })
      .expect(200);
    assert.equal(submitted.body.submitted, true);
    assert.equal(submitted.body.result.result.attemptedQuestions, 30);
    assert.equal(submitted.body.result.result.correctAnswers, 9);
    assert.equal(submitted.body.result.result.percentage, 30);

    const duplicate = await agent.post('/api/candidate/submit')
      .send({ answers })
      .expect(200);
    assert.equal(duplicate.body.alreadySubmitted, true);

    const result = await agent.get('/api/candidate/result').expect(200);
    assert.equal(result.body.answers.length, 30);
    assert.equal(result.body.answers[0].correctAnswer, 'B');
  } finally {
    await testApp.cleanup();
  }
});

test('admin APIs require authentication and return database-backed dashboard data', async () => {
  const testApp = await buildTestApp();
  const agent = request.agent(testApp.app);

  try {
    await agent.get('/api/admin/dashboard').expect(401);

    const hash = await bcrypt.hash('TestPassword123!', 12);
    await testApp.database.query(
      'INSERT INTO admin_users (username, password_hash) VALUES (?, ?)',
      ['admin', hash]
    );

    const csrf = await agent.get('/api/admin/csrf').expect(200);
    await agent.post('/api/admin/login')
      .set('X-CSRF-Token', csrf.body.csrfToken)
      .send({ username: 'admin', password: 'TestPassword123!' })
      .expect(200);

    const dashboard = await agent.get('/api/admin/dashboard').expect(200);
    assert.equal(dashboard.body.totals.candidates, 0);
    assert.equal(dashboard.body.totals.testsStarted, 0);

    const results = await agent.get('/api/admin/results').expect(200);
    assert.equal(results.body.total, 0);
  } finally {
    await testApp.cleanup();
  }
});

test('protected admin UI redirects unauthenticated users', async () => {
  const testApp = await buildTestApp();

  try {
    const response = await request(testApp.app)
      .get('/admin/index.html')
      .expect(302);
    assert.equal(response.headers.location, '/admin/login.html');
  } finally {
    await testApp.cleanup();
  }
});

test('static candidate and admin pages are delivered by the Express app', async () => {
  const testApp = await buildTestApp();

  try {
    const candidate = await request(testApp.app)
      .get('/')
      .expect(200);
    assert.match(candidate.text, /Start Test/);

    await request(testApp.app)
      .get('/css/app.css')
      .expect(200);
    await request(testApp.app)
      .get('/js/candidate-details.js')
      .expect(200);

    const exam = await request(testApp.app)
      .get('/exam.html')
      .expect(200);
    assert.match(exam.text, /Technical questions/);

    const adminLogin = await request(testApp.app)
      .get('/admin/login.html')
      .expect(200);
    assert.match(adminLogin.text, /Sign in to the dashboard/);

    await request(testApp.app)
      .get('/admin/css/admin.css')
      .expect(200);
    await request(testApp.app)
      .get('/admin/js/login.js')
      .expect(200);

    await request(testApp.app)
      .get('/admin/index.html')
      .expect(302);
  } finally {
    await testApp.cleanup();
  }
});

test('health endpoint reports unavailable database without claiming success', async () => {
  const app = createApp({
    database: { isHealthy: async () => false },
    config
  });

  const response = await request(app)
    .get('/api/health')
    .expect(503);

  assert.equal(response.body.status, 'degraded');
});

test('health endpoint sanitizes database connection failures', async () => {
  const originalError = console.error;
  let logOutput = '';
  console.error = value => {
    logOutput += value;
  };
  const app = createApp({
    database: {
      async isHealthy() {
        const error = new Error('sensitive database endpoint');
        error.code = 'ECONNREFUSED';
        throw error;
      }
    },
    config
  });

  try {
    const response = await request(app)
      .get('/api/health')
      .expect(500);

    assert.deepEqual(response.body, { error: 'Internal server error' });
  } finally {
    console.error = originalError;
  }

  assert.match(logOutput, /database_connection/);
  assert.match(logOutput, /ECONNREFUSED/);
  assert.doesNotMatch(logOutput, /sensitive database endpoint/);
});

test('candidate interaction finalizes an expired session', async () => {
  const testApp = await buildTestApp();
  const agent = request.agent(testApp.app);

  try {
    const start = await agent.post('/api/candidate/start')
      .send({
        name: 'Expired Candidate',
        jobRole: 'Electrical Technician',
        jobExperience: 'Fresher'
      })
      .expect(201);

    const pastDeadline = formatDbDate(new Date(Date.now() - 60 * 1000));
    await testApp.database.query(
      'UPDATE exam_sessions SET deadline = ? WHERE id = ?',
      [pastDeadline, start.body.sessionId]
    );

    const session = await agent.get('/api/candidate/session').expect(200);
    assert.equal(session.body.status, 'expired');

    const result = await agent.get('/api/candidate/result').expect(200);
    assert.equal(result.body.result.submissionStatus, 'expired');
    assert.equal(result.body.result.attemptedQuestions, 0);
  } finally {
    await testApp.cleanup();
  }
});
