// Figures for the overview and analytics screens, from GET /admin/ctr-summary (verified checks per
// day and per person). "Done rate" is done ÷ checks with an answer (done, needs review, not done);
// unavailable and pending checks have no answer yet, so they are left out of it.
import { useCallback, useEffect, useRef, useState } from "react";
import API from "../services/api";
import { errorText } from "./format";

export const RANGES = [["7", "Last 7 days"], ["30", "Last 30 days"], ["90", "Last 90 days"]];

export function useCtrSummary(days) {
  const [state, setState] = useState({ data: null, loading: true, error: "" });
  const request = useRef(0);
  const load = useCallback(async () => {
    const current = ++request.current;
    setState((was) => ({ ...was, loading: true, error: "" }));
    try {
      const { data } = await API.get("/admin/ctr-summary", { params: { days } });
      if (current === request.current) setState({ data, loading: false, error: "" });
    } catch (error) {
      if (current === request.current) setState((was) => ({ ...was, loading: false, error: errorText(error, "Could not load the CTR figures. Try again.") }));
    }
  }, [days]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load };
}

/** Checks that got an answer. */
export const answered = (counts) => (counts ? counts.done + counts.review + counts.not_done : 0);
/** done ÷ answered, or null when nothing was answered. */
export const doneRate = (counts) => (answered(counts) ? counts.done / answered(counts) : null);

const sumCounts = (list) => list.reduce((all, counts) => {
  for (const key of ["done", "review", "not_done", "unavailable", "pending", "total"]) all[key] += counts?.[key] || 0;
  return all;
}, { done: 0, review: 0, not_done: 0, unavailable: 0, pending: 0, total: 0 });
export { sumCounts };

/** A count's change against the period before: "+12.0%" with its direction. */
export function countChange(now, before, days) {
  if (now == null || before == null) return null;
  const note = `vs. previous ${days} days`;
  if (!before) return now ? { text: "New", direction: "up", good: true, note } : { text: "No change", direction: "flat", note };
  const change = (now - before) / before;
  if (Math.abs(change) < 0.0005) return { text: "0.0%", direction: "flat", note };
  return { text: `${change > 0 ? "+" : ""}${(change * 100).toFixed(1)}%`, direction: change > 0 ? "up" : "down", good: change > 0, note };
}

/** A rate's change in percentage points: "+0.19 pp". */
export function rateChange(now, before, days) {
  if (now == null || before == null) return null;
  const note = `vs. previous ${days} days`;
  const points = (now - before) * 100;
  if (Math.abs(points) < 0.005) return { text: "0.00 pp", direction: "flat", note };
  return { text: `${points > 0 ? "+" : ""}${points.toFixed(2)} pp`, direction: points > 0 ? "up" : "down", good: points > 0, note };
}

const shortDay = (day) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
export { shortDay };

/** Day rows as weeks (7 days each, ending on the last day), labelled "3 Feb – 9 Feb". */
export function weeks(daily) {
  const out = [];
  for (let end = daily.length; end > 0; end -= 7) {
    const slice = daily.slice(Math.max(0, end - 7), end);
    out.unshift({ label: slice.length > 1 ? `${shortDay(slice[0].date)} – ${shortDay(slice.at(-1).date)}` : shortDay(slice[0].date), counts: sumCounts(slice) });
  }
  return out;
}

/** Saves rows as a CSV file. rows: arrays of plain values; the first row is the header. */
export function saveCsv(filename, rows) {
  const cell = (value) => { const text = value == null ? "" : String(value); return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text; };
  const blob = new Blob([rows.map((row) => row.map(cell).join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** The period's day rows for one platform (or all), as a CSV. */
export function exportSummary(summary, platforms, filename) {
  const header = ["Date", ...platforms.flatMap((key) => [`${key} checked`, `${key} done`, `${key} needs review`, `${key} not done`, `${key} unavailable`, `${key} done rate`])];
  const days = summary.platforms[platforms[0]].daily.map((row) => row.date);
  const rows = days.map((date, index) => [date, ...platforms.flatMap((key) => {
    const row = summary.platforms[key].daily[index];
    const rate = doneRate(row);
    return [row.total, row.done, row.review, row.not_done, row.unavailable, rate == null ? "" : (rate * 100).toFixed(1)];
  })]);
  saveCsv(filename, [header, ...rows]);
}
