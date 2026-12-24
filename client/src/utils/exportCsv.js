// Builds a CSV file in the browser and downloads it. Excel and Google Sheets both open it.
// The byte-order mark makes Excel read "₹" and other non-English text correctly.

const cell = (value) => {
  const text = value === null || value === undefined ? "" : String(value);
  // Quote every cell; double any quotes inside. A leading = + - @ is prefixed so a
  // spreadsheet never runs it as a formula.
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

export const toCsv = (columns, rows) =>
  [columns.map((column) => cell(column.label)).join(","),
    ...rows.map((row) => columns.map((column) => cell(column.value(row))).join(","))].join("\r\n");

export function downloadCsv(filename, columns, rows) {
  const blob = new Blob(["\ufeff", toCsv(columns, rows)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
