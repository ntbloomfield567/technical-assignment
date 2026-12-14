const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');

function normalizeSqliteRow(row) {
  return row && typeof row === 'object' ? { ...row } : row;
}

async function createDatabase(options) {
  if (options.dialect === 'sqlite') {
    const { DatabaseSync } = require('node:sqlite');
    const directory = path.dirname(options.sqlitePath);
    fs.mkdirSync(directory, { recursive: true });
    const database = new DatabaseSync(options.sqlitePath);
    database.exec('PRAGMA foreign_keys = ON;');

    const query = async (sql, params = []) => {
      const statement = database.prepare(sql);
      const normalized = sql.trim().toUpperCase().startsWith('SELECT') ||
        sql.trim().toUpperCase().startsWith('WITH') ||
        sql.trim().toUpperCase().startsWith('PRAGMA');
      if (normalized) {
        return statement.all(...params).map(normalizeSqliteRow);
      }
      const result = statement.run(...params);
      return {
        affectedRows: result.changes,
        insertId: Number(result.lastInsertRowid || 0)
      };
    };

    const transaction = async (callback) => {
      database.exec('BEGIN IMMEDIATE');
      try {
        const result = await callback({ query });
        database.exec('COMMIT');
        return result;
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    };

    return {
      dialect: 'sqlite',
      query,
      transaction,
      async close() {
        database.close();
      },
      async isHealthy() {
        const rows = await query('SELECT 1 AS ok');
        return rows[0]?.ok === 1;
      },
      raw: database
    };
  }

  const ssl = options.ssl
    ? {
      rejectUnauthorized: options.sslRejectUnauthorized !== false,
      ...(options.sslCa ? { ca: options.sslCa } : {})
    }
    : undefined;

  const pool = mysql.createPool({
    host: options.host,
    port: options.port,
    database: options.database,
    user: options.user,
    password: options.password,
    waitForConnections: true,
    connectionLimit: options.connectionLimit,
    queueLimit: 0,
    timezone: 'Z',
    dateStrings: true,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000,
    connectTimeout: 10000,
    ...(ssl ? { ssl } : {})
  });

  const query = async (sql, params = []) => {
    const [rows] = await pool.execute(sql, params);
    return rows;
  };

  const transaction = async (callback) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const result = await callback({
        query: async (sql, params = []) => {
          const [rows] = await connection.execute(sql, params);
          return rows;
        }
      });
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  };

  return {
    dialect: 'mysql',
    query,
    transaction,
    async close() {
      await pool.end();
    },
    async isHealthy() {
      const rows = await query('SELECT 1 AS ok');
      return rows[0]?.ok === 1;
    },
    raw: pool
  };
}

module.exports = { createDatabase };
