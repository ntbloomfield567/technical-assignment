const test = require('node:test');
const assert = require('node:assert/strict');
const { createHandler } = require('../../api/index');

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
  const handler = createHandler(async () => {
    throw new Error('database credentials');
  });
  const response = createResponse();

  await handler({}, response);

  assert.equal(response.statusCode, 500);
  assert.deepEqual(response.body, { error: 'Service unavailable' });
});
