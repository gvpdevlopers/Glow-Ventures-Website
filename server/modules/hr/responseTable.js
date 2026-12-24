// Billing responses as one table: the Excel download and the Google Sheet backup
// both use it, so they always have the same columns.

const STATUS_LABELS = Object.freeze({ new: "New", reviewed: "Reviewed" });

const reference = (number) => `BA-${String(number || 0).padStart(4, "0")}`;

// "2026-12-23 16:12": sorts correctly as text and reads the same everywhere.
const istParts = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
const ist = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const part = Object.fromEntries(istParts.formatToParts(date).map(({ type, value: text }) => [type, text]));
  return `${part.year}-${part.month}-${part.day} ${part.hour}:${part.minute}`;
};

/**
 * Columns: the form's current fields in order, then any field that only older
 * responses have (it was removed from the form later), marked as removed.
 */
function responseColumns(form, responses) {
  const columns = form.fields.map((field) => ({ id: field.id, label: field.label }));
  const known = new Set(columns.map((column) => column.id));
  for (const response of responses) {
    for (const field of response.fields || []) {
      if (known.has(field.id) || !String(response.answers?.[field.id] ?? "")) continue;
      known.add(field.id);
      columns.push({ id: field.id, label: `${field.label} (removed from the form)` });
    }
  }
  return columns;
}

/** [header, ...rows] for `responses` (oldest first). */
function responseTable(form, responses) {
  const columns = responseColumns(form, responses);
  const header = ["Reference", "Submitted (IST)", "Status", ...columns.map((column) => column.label),
    "Terms accepted (IST)", "Terms version", "Notes", "Last edited (IST)", "Last edited by"];
  const rows = responses.map((response) => [
    reference(response.number),
    ist(response.createdAt),
    STATUS_LABELS[response.status] || response.status || "",
    ...columns.map((column) => String(response.answers?.[column.id] ?? "")),
    ist(response.acceptedAt),
    response.agreementRevision ? String(response.agreementRevision) : "",
    response.notes || "",
    ist(response.editedAt),
    // Stored as { id, name }; older test data may hold the name alone.
    (typeof response.editedBy === "string" ? response.editedBy : response.editedBy?.name) || "",
  ]);
  return [header, ...rows];
}

/** An Excel workbook (xlsx) of the table. */
async function responseWorkbook(table) {
  const ExcelJS = require("exceljs");
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Glow Hub";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet("Billing responses", { views: [{ state: "frozen", ySplit: 1 }] });
  // Every value is written as text, so nothing a client typed can run as a formula.
  table.forEach((row) => sheet.addRow(row.map((value) => String(value ?? ""))));
  const header = sheet.getRow(1);
  header.font = { bold: true };
  header.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF4F4F5" } };
  header.alignment = { vertical: "middle", wrapText: true };
  table[0].forEach((_, index) => {
    const longest = Math.max(...table.map((row) => String(row[index] ?? "").split("\n").reduce((max, line) => Math.max(max, line.length), 0)));
    const column = sheet.getColumn(index + 1);
    column.width = Math.min(60, Math.max(12, longest + 2));
    column.alignment = { vertical: "top", wrapText: longest > 60 };
  });
  if (table.length > 1) sheet.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: table[0].length } };
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

module.exports = { STATUS_LABELS, reference, ist, responseColumns, responseTable, responseWorkbook };
