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

// Below this many in the period before, a percentage says more about the small base than the
// change (10 checks to 1,779 reads as +17690%), so the cards show the plain difference instead.
export const MIN_BASE = 20;
const n = (value) => Math.abs(value).toLocaleString("en-IN");

/** A count's change against the period before: "+12.0%", or "+1,769" when the earlier count is small. */
export function countChange(now, before, days) {
  if (now == null || before == null) return null;
  // Nothing in either period: there is no change to report, so no badge beside the zero.
  if (now === 0 && before === 0) return null;
  const note = `vs. previous ${days} days`;
  if (now === before) return { text: before < MIN_BASE ? "No change" : "0.0%", direction: "flat", note };
  if (before < MIN_BASE) {
    const diff = now - before;
    return { text: `${diff > 0 ? "+" : "\u2212"}${n(diff)}`, direction: diff > 0 ? "up" : "down", good: diff > 0, note: `vs. ${n(before)} in the previous ${days} days` };
  }
  const change = (now - before) / before;
  if (Math.abs(change) < 0.0005) return { text: "0.0%", direction: "flat", note };
  return { text: `${change > 0 ? "+" : "\u2212"}${Math.abs(change * 100).toFixed(1)}%`, direction: change > 0 ? "up" : "down", good: change > 0, note };
}

/** A rate's change in percentage points: "+0.19 pp". Null when the period before had too few answered checks to compare. */
export function rateChange(now, before, days, beforeAnswered = MIN_BASE) {
  if (now == null || before == null || beforeAnswered < MIN_BASE) return null;
  const note = `vs. previous ${days} days`;
  const points = (now - before) * 100;
  if (Math.abs(points) < 0.005) return { text: "0.00 pp", direction: "flat", note };
  return { text: `${points > 0 ? "+" : "\u2212"}${Math.abs(points).toFixed(2)} pp`, direction: points > 0 ? "up" : "down", good: points > 0, note };
}

/** The small lines under the Checks, Done and Done rate cards: what the figures are made of. */
export function kpiHints(totals, previous, days) {
  if (!totals) return {};
  const waiting = totals.pending + totals.unavailable;
  const checks = [`${n(answered(totals))} with an answer`];
  if (totals.pending) checks.push(`${n(totals.pending)} waiting`);
  if (totals.unavailable) checks.push(`${n(totals.unavailable)} unavailable`);
  return {
    checks: waiting ? checks.join(", ") : undefined,
    done: totals.review ? `${n(totals.review)} need review, ${n(totals.not_done)} not done` : undefined,
    rate: !answered(totals) ? "No answered checks yet"
      : answered(previous) < MIN_BASE ? `Too few answered checks in the previous ${days} days to compare`
      : "Done out of answered checks",
  };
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
