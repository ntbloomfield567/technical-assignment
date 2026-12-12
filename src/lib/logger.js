function write(level, message, details) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message
  };

  if (details instanceof Error) {
    entry.error = {
      name: details.name,
      message: details.message,
      stack: details.stack
    };
  } else if (details) {
    entry.details = details;
  }

  const output = JSON.stringify(entry);
  if (level === 'error') {
    console.error(output);
  } else {
    console.log(output);
  }
}

const logger = {
  info(message, details) {
    write('info', message, details);
  },
  warn(message, details) {
    write('warn', message, details);
  },
  error(message, details) {
    write('error', message, details);
  }
};

module.exports = { logger };
