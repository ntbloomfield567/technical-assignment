function getSafeErrorDetails(error, fallbackCategory) {
  const code = typeof error?.code === 'string' &&
    /^[A-Z0-9_]{1,64}$/.test(error.code)
    ? error.code
    : undefined;
  const missingVariables = Array.isArray(error?.missingVariables)
    ? error.missingVariables.filter(name => /^[A-Z0-9_]{1,64}$/.test(name))
    : undefined;
  const databaseError = code && (
    code.startsWith('ER_') ||
    ['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN'].includes(code) ||
    code.startsWith('CERT_')
  );

  return {
    category: error?.code === 'CONFIG_MISSING_ENV'
      ? 'configuration'
      : databaseError
        ? 'database_connection'
        : fallbackCategory,
    ...(code ? { code } : {}),
    ...(missingVariables?.length ? { missingVariables } : {}),
    ...(error?.name ? { errorName: String(error.name).slice(0, 64) } : {})
  };
}

module.exports = { getSafeErrorDetails };
