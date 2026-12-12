function csvEscape(value) {
  if (value === null || value === undefined) {
    return '';
  }
  const text = String(value);
  if (/[",\r\n]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function createCsv(rows, columns) {
  const header = columns.map(column => csvEscape(column.label)).join(',');
  const body = rows.map(row =>
    columns.map(column => csvEscape(row[column.key])).join(',')
  );
  return `\uFEFF${[header, ...body].join('\r\n')}\r\n`;
}

module.exports = { createCsv };
