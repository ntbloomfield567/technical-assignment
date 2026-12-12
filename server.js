require('dotenv').config();

const { createApp } = require('./src/app');
const { createDatabase } = require('./src/db');
const { config } = require('./src/config');
const { logger } = require('./src/lib/logger');
const { finalizeExpiredSessions } = require('./src/services/exam');

async function start() {
  try {
    const database = await createDatabase(config.database);
    const app = createApp({ database, config });
    const server = app.listen(config.port, () => {
      logger.info('Server listening', { port: config.port, dialect: config.database.dialect });
    });

    await finalizeExpiredSessions(database);
    const expiryWorker = setInterval(async () => {
      try {
        const finalized = await finalizeExpiredSessions(database);
        if (finalized > 0) {
          logger.info('Expired examinations finalized', { count: finalized });
        }
      } catch (error) {
        logger.error('Expired examination worker failed', error);
      }
    }, 60 * 1000);
    expiryWorker.unref();

    const shutdown = async (signal) => {
      logger.info('Shutdown requested', { signal });
      server.close(async () => {
        clearInterval(expiryWorker);
        await database.close();
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    logger.error('Server failed to start', error);
    process.exit(1);
  }
}

start();
