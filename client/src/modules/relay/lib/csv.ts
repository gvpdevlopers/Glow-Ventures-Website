import { CHANNEL_LABEL, FLAG_LABEL, STATUS_LABEL, TYPE_LABEL, type SupportRequest } from "./types";
import { formatClock } from "./time";

function cell(v: string | number | null | undefined) {
  const s = v == null ? "" : String(v);
  if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
  return s;
}

// The old support sheet's columns first (date, order ID, issue, source, status, flag), then who
// added and owns it, so an export reads like the sheet the team knows.
export function requestsToCsv(rows: SupportRequest[]) {
  const header = ["Date", "Order ID", "Issue", "Came from", "Status", "Customer flag", "Added by", "Assigned to", "Service", "First raised", "Refunded ($)", "Notes"];
  const lines = [header.join(",")];
  for (const r of rows) {
    lines.push([
      cell(formatClock(r.createdAt)),
      cell(r.orderId),
      cell(TYPE_LABEL[r.type]),
      cell(CHANNEL_LABEL[r.channel]),
      cell(STATUS_LABEL[r.status]),
      cell(r.flag ? FLAG_LABEL[r.flag] : ""),
      cell(r.createdBy?.name),
      cell(r.assignedTo?.name),
      cell(r.service ? `${r.service.serviceId} - ${r.service.name}` : r.order?.service),
      cell(r.firstRaisedAt ? formatClock(r.firstRaisedAt) : ""),
      cell(r.refundAmount != null ? r.refundAmount.toFixed(2) : ""),
      cell(r.notes),
    ].join(","));
  }
  return lines.join("\n");
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
