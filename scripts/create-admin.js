require('dotenv').config();

const readline = require('node:readline/promises');
const fs = require('node:fs');
const { stdin, stdout } = require('node:process');
const bcrypt = require('bcryptjs');
const { config } = require('../src/config');
const { createDatabase } = require('../src/db');
const { logger } = require('../src/lib/logger');

function validateUsername(value) {
  return /^[a-zA-Z0-9_.-]{3,100}$/.test(value);
}

function promptHidden(prompt) {
  return new Promise((resolve, reject) => {
    stdout.write(prompt);
    let value = '';
    stdin.setEncoding('utf8');
    stdin.setRawMode(true);
    stdin.resume();

    const cleanup = () => {
      stdin.removeListener('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write('\n');
    };

    const onData = chunk => {
      if (chunk === '\r' || chunk === '\n') {
        cleanup();
        resolve(value);
      } else if (chunk === '\u0003') {
        cleanup();
        reject(new Error('Admin setup cancelled'));
      } else if (chunk === '\u007f' || chunk === '\b') {
        value = value.slice(0, -1);
      } else {
        value += chunk;
      }
    };

    stdin.on('data', onData);
  });
}

async function main() {
  let username;
  let password;

  if (stdin.isTTY) {
    const rl = readline.createInterface({ input: stdin, output: stdout });
    username = (await rl.question('Admin username: ')).trim();
    rl.close();
    password = await promptHidden('Admin password (minimum 12 characters): ');
  } else {
    const lines = fs.readFileSync(0, 'utf8').split(/\r?\n/);
    username = (lines[0] || '').trim();
    password = lines[1] || '';
  }

  if (!validateUsername(username)) {
    throw new Error('Username must be 3-100 characters and use letters, numbers, dots, underscores, or hyphens');
  }
  if (password.length < 12) {
    throw new Error('Password must contain at least 12 characters');
  }

  const database = await createDatabase(config.database);
  const hash = await bcrypt.hash(password, 12);
  const existing = await database.query(
    'SELECT id FROM admin_users WHERE username = ?',
    [username]
  );

  if (existing.length > 0) {
    throw new Error('An admin with this username already exists');
  }

  await database.query(
    'INSERT INTO admin_users (username, password_hash) VALUES (?, ?)',
    [username, hash]
  );
  await database.close();
  logger.info('Admin account created', { username });
}

main().catch(error => {
  logger.error('Admin account creation failed', error);
  process.exit(1);
});
