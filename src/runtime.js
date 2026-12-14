require('dotenv').config();

const { createDatabase } = require('./db');
const { createApp } = require('./app');
const { config } = require('./config');

let databasePromise = null;
let appPromise = null;

function resetDatabasePromise() {
  databasePromise = null;
}

async function getDatabase() {
  if (!databasePromise) {
    databasePromise = createDatabase(config.database).catch(error => {
      resetDatabasePromise();
      throw error;
    });
  }
  return databasePromise;
}

async function getApp() {
  if (!appPromise) {
    appPromise = getDatabase()
      .then(database => createApp({ database, config }))
      .catch(error => {
        appPromise = null;
        throw error;
      });
  }
  return appPromise;
}

module.exports = { getApp, getDatabase, config };
