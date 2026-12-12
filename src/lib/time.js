function formatDbDate(date) {
  return date.toISOString().replace('T', ' ').replace('Z', '');
}

function parseDbDate(value) {
  if (value instanceof Date) {
    return value;
  }
  const normalized = String(value).replace(' ', 'T');
  const withZone = /Z$/.test(normalized) ? normalized : `${normalized}Z`;
  return new Date(withZone);
}

module.exports = { formatDbDate, parseDbDate };
