require('dotenv').config();

const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');
const { config } = require('../src/config');
const { createDatabase } = require('../src/db');
const { seedQuestions } = require('../src/db/seed');
const { logger } = require('../src/lib/logger');

async function initializeMySql() {
  const connection = await mysql.createConnection({
    host: config.database.host,
    port: config.database.port,
    user: config.database.user,
    password: config.database.password,
    multipleStatements: true
  });

  const databaseName = config.database.database.replace(/[^a-zA-Z0-9_]/g, '');
  if (!databaseName) {
    throw new Error('DB_NAME contains no safe characters');
  }

  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${databaseName}\`
     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await connection.end();

  const database = await createDatabase(config.database);
  const schema = fs.readFileSync(path.resolve(__dirname, '../src/db/schema-mysql.sql'), 'utf8');
  await database.raw.query(schema);
  const count = await seedQuestions(database);
  await database.close();
  return count;
}

async function initializeSqlite() {
  const database = await createDatabase(config.database);
  const schema = fs.readFileSync(path.resolve(__dirname, '../src/db/schema-sqlite.sql'), 'utf8');
  database.raw.exec(schema);
  const count = await seedQuestions(database);
  await database.close();
  return count;
}

async function main() {
  const count = config.database.dialect === 'mysql'
    ? await initializeMySql()
    : await initializeSqlite();
  logger.info('Database initialized', { dialect: config.database.dialect, questionCount: count });
}

main().catch(error => {
  logger.error('Database initialization failed', error);
  process.exit(1);
});
