const { createHandler } = require('../src/lib/vercel-handler');

const handler = createHandler(async () => {
  const { getApp } = require('../src/runtime');
  return getApp();
});

module.exports = handler;
