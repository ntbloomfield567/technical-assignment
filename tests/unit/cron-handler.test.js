const test = require('node:test');
const assert = require('node:assert/strict');
const { createCronHandler } = require('../../api/cron/finalize-expired');

function createResponse() {
  return {
    statusCode: 200,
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

test('Vercel cron rejects missing or invalid authorization', async () => {
  const handler = createCronHandler({
    cronSecret: 'test-secret',
    getDatabase: async () => ({}),
    finalizeExpiredSessions: async () => 0
  });

  const missing = createResponse();
  await handler({ headers: {} }, missing);
  assert.equal(missing.statusCode, 401);

  const invalid = createResponse();
  await handler({ headers: { authorization: 'Bearer wrong' } }, invalid);
  assert.equal(invalid.statusCode, 401);
});

test('Vercel cron finalizes expired sessions with the configured secret', async () => {
  let receivedDatabase = null;
  const database = { marker: true };
  const handler = createCronHandler({
    cronSecret: 'test-secret',
    getDatabase: async () => database,
    finalizeExpiredSessions: async value => {
      receivedDatabase = value;
      return 3;
    }
  });
  const response = createResponse();

  await handler({
    headers: { authorization: 'Bearer test-secret' }
  }, response);

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.finalized, 3);
  assert.equal(receivedDatabase, database);
});
