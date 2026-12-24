// CSV downloads (Excel and Google Sheets open them). Every cell is quoted, and a
// cell that starts with = + - @ (or a tab or carriage return) gets a leading
// apostrophe, so a spreadsheet shows it as text instead of running it as a
// formula. Matches client/src/utils/exportCsv.js.
const cell = (value) => {
  const text = value == null ? "" : value instanceof Date ? value.toISOString() : String(value);
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** columns: [[label, (row) => value], ...] */
const toCsv = (columns, rows) => [
  columns.map(([label]) => cell(label)).join(","),
  ...rows.map((row) => columns.map(([, read]) => cell(read(row))).join(",")),
].join("\r\n");

function sendCsv(res, filename, columns, rows) {
  res.set("Content-Type", "text/csv; charset=utf-8");
  res.set("Cache-Control", "no-store");
  res.attachment(filename);
  // The byte-order mark makes Excel read non-English text correctly.
  res.send(`\ufeff${toCsv(columns, rows)}\r\n`);
}

const personName = (person) => person?.fullName || person?.username || "";
const dateOnly = (value) => (value ? new Date(value).toISOString().slice(0, 10) : "");

module.exports = { toCsv, sendCsv, personName, dateOnly };
