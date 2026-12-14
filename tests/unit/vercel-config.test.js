const test = require('node:test');
const assert = require('node:assert/strict');
const config = require('../../vercel.json');

test('Vercel configuration routes API, protected admin pages, and cron', () => {
  assert.equal(config.rewrites.some(rule =>
    rule.source === '/api/candidate/(.*)' &&
    rule.destination === '/api'
  ), true);
  assert.equal(config.rewrites.some(rule =>
    rule.source === '/api/admin/(.*)' &&
    rule.destination === '/api'
  ), true);
  assert.equal(config.rewrites.some(rule =>
    rule.source === '/admin/index.html' &&
    rule.destination === '/api'
  ), true);
  assert.equal(config.crons.some(rule =>
    rule.path === '/api/cron/finalize-expired' &&
    rule.schedule === '0 0 * * *'
  ), true);
});
