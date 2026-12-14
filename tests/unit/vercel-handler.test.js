const test = require('node:test');
const assert = require('node:assert/strict');
const { createHandler } = require('../../src/lib/vercel-handler');
const deployedHandler = require('../../api/index');

function createResponse() {
  return {
    statusCode: 200,
    headersSent: false,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    }
  };
}

test('Vercel API entrypoint exports only a handler function', () => {
  assert.equal(typeof deployedHandler, 'function');
  assert.deepEqual(Object.keys(deployedHandler), []);
});

test('Vercel handler initializes the Express app once and forwards requests', async () => {
  let initializationCount = 0;
  let forwardedCount = 0;
  const handler = createHandler(async () => {
    initializationCount += 1;
    return (req, res) => {
      forwardedCount += 1;
      res.status(200).json({ ok: true });
    };
  });

  const first = createResponse();
  await handler({}, first);
  const second = createResponse();
  await handler({}, second);

  assert.equal(initializationCount, 1);
  assert.equal(forwardedCount, 2);
  assert.equal(first.body.ok, true);
  assert.equal(second.body.ok, true);
});

test('Vercel handler returns sanitized initialization errors', async () => {
  const originalError = console.error;
  let logOutput = '';
  console.error = value => {
    logOutput += value;
  };
  const handler = createHandler(async () => {
    const error = new Error('sensitive database details');
    error.code = 'ECONNREFUSED';
    throw error;
  });
  const response = createResponse();

  try {
    await handler({}, response);
  } finally {
    console.error = originalError;
  }

  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.body, { error: 'Service unavailable' });
  assert.match(logOutput, /database_connection/);
  assert.match(logOutput, /ECONNREFUSED/);
  assert.doesNotMatch(logOutput, /sensitive database details/);
});
