const path = require('node:path');

function getMissingRequiredEnvironmentVariables(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const requiredNames = [
    ...(nodeEnv === 'production'
      ? ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']
      : []),
    ...(nodeEnv === 'test' ? [] : ['JWT_SECRET', 'COOKIE_SECRET', 'CRON_SECRET'])
  ];

  return requiredNames.filter(name => !env[name]);
}

function required(name) {
  return process.env[name];
}

function assertRequiredEnvironmentVariables(env = process.env) {
  const missing = getMissingRequiredEnvironmentVariables(env);
  if (missing.length > 0) {
    const error = new Error(`Missing required environment variables: ${missing.join(', ')}`);
    error.code = 'CONFIG_MISSING_ENV';
    error.missingVariables = missing;
    throw error;
  }
}

const nodeEnv = process.env.NODE_ENV || 'development';
const dbDialect = (process.env.DB_DIALECT || 'mysql').toLowerCase();
const isProduction = nodeEnv === 'production';

assertRequiredEnvironmentVariables();

if (!['mysql', 'sqlite'].includes(dbDialect)) {
  throw new Error('DB_DIALECT must be mysql or sqlite');
}

if (isProduction && dbDialect !== 'mysql') {
  throw new Error('Production deployments must use MySQL');
}

const config = {
  nodeEnv,
  port: Number(process.env.PORT || 3000),
  appBaseUrl: process.env.APP_BASE_URL || 'http://localhost:3000',
  trustedOrigins: (process.env.TRUSTED_ORIGINS || '').split(',').map(v => v.trim()).filter(Boolean),
  database: {
    dialect: dbDialect,
    host: isProduction ? required('DB_HOST') : (process.env.DB_HOST || '127.0.0.1'),
    port: Number(process.env.DB_PORT || 3306),
    database: isProduction
      ? required('DB_NAME')
      : (process.env.DB_NAME || 'electrical_assessment'),
    user: isProduction
      ? required('DB_USER')
      : (process.env.DB_USER || 'assessment_app'),
    password: isProduction
      ? required('DB_PASSWORD')
      : (process.env.DB_PASSWORD || ''),
    connectionLimit: Number(process.env.DB_CONNECTION_LIMIT || 10),
    ssl: process.env.DB_SSL === 'true',
    sslRejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
    sslCa: process.env.DB_SSL_CA || '',
    sqlitePath: path.resolve(process.env.SQLITE_PATH || './data/assessment.sqlite')
  },
  auth: {
    jwtSecret: process.env.JWT_SECRET || 'test-jwt-secret',
    cookieSecret: process.env.COOKIE_SECRET || 'test-cookie-secret',
    adminCookieName: process.env.ADMIN_COOKIE_NAME || 'assessment_admin',
    candidateCookieName: process.env.CANDIDATE_COOKIE_NAME || 'assessment_candidate',
    cronSecret: process.env.CRON_SECRET || 'test-cron-secret'
  }
};

module.exports = {
  config,
  assertRequiredEnvironmentVariables,
  getMissingRequiredEnvironmentVariables
};
