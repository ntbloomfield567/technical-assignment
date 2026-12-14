const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const config = require('../../vercel.json');

test('Vercel configuration routes API, protected admin pages, and cron', () => {
  assert.equal(config.framework, null);
  assert.equal(config.rewrites.some(rule =>
    rule.source === '/api/candidate/(.*)' &&
    rule.destination === '/api'
  ), true);
  assert.equal(config.rewrites.some(rule =>
    rule.source === '/api/admin/(.*)' &&
    rule.destination === '/api'
  ), true);
  assert.equal(config.rewrites.some(rule =>
    rule.source === '/admin' &&
    rule.destination === '/api'
  ), true);
  assert.equal(config.rewrites.some(rule =>
    rule.source === '/admin/index.html' &&
    rule.destination === '/api'
  ), true);
  assert.equal(config.rewrites.some(rule =>
    rule.source === '/admin/result.html' &&
    rule.destination === '/api'
  ), true);
  assert.equal(config.rewrites.some(rule => rule.source === '/admin/(.*)'), false);
  assert.equal(fs.existsSync(path.resolve(__dirname, '../../public/admin/login.html')), true);
  assert.equal(fs.existsSync(path.resolve(__dirname, '../../public/admin/css/admin.css')), true);
  assert.equal(fs.existsSync(path.resolve(__dirname, '../../public/admin/js/login.js')), true);
  assert.equal(config.crons.some(rule =>
    rule.path === '/api/cron/finalize-expired' &&
    rule.schedule === '0 0 * * *'
  ), true);
});

test('production config reports required environment variable names without values', () => {
  const result = spawnSync(process.execPath, ['-e', `
    try {
      require('./src/config');
      process.exit(2);
    } catch (error) {
      console.log(JSON.stringify({
        code: error.code,
        missingVariables: error.missingVariables
      }));
    }
  `], {
    cwd: path.resolve(__dirname, '../..'),
    encoding: 'utf8',
    env: {
      PATH: process.env.PATH,
      SystemRoot: process.env.SystemRoot,
      NODE_ENV: 'production',
      DB_DIALECT: 'mysql'
    }
  });

  assert.equal(result.status, 0, result.stderr);
  const diagnostic = JSON.parse(result.stdout.trim());
  assert.equal(diagnostic.code, 'CONFIG_MISSING_ENV');
  assert.deepEqual(diagnostic.missingVariables, [
    'DB_HOST',
    'DB_NAME',
    'DB_USER',
    'DB_PASSWORD',
    'JWT_SECRET',
    'COOKIE_SECRET',
    'CRON_SECRET'
  ]);
});
