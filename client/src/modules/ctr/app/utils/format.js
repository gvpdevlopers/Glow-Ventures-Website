// Plain helpers for the CTR screens: platform names, India-time dates, server
// messages and file downloads. Components live in ../components/ui.jsx.
import API from "../services/api";

export const PLATFORM_NAMES = { instagram: "Instagram", reddit: "Reddit", quora: "Quora", bhw: "BlackHatWorld" };

const valid = (value) => value != null && value !== "" && Number.isFinite(new Date(value).getTime());
const ist = (options) => new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", ...options });
/** "24 Dec 2026, 4:14 pm" in India time, or a dash. */
export const formatDateTime = (value) => (valid(value) ? ist({ dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—");
/** "24 Dec 2026" in India time, or a dash. */
export const formatDate = (value) => (valid(value) ? ist({ dateStyle: "medium" }).format(new Date(value)) : "—");
/** "4:14 pm" in India time, or nothing. */
export const formatTime = (value) => (valid(value) ? ist({ hour: "numeric", minute: "2-digit" }).format(new Date(value)) : "");
/** Today's business date (India), "YYYY-MM-DD". */
export const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
/** "2026-12-24" as "24 Dec 2026". */
export const dayLabel = (day) => (/^\d{4}-\d{2}-\d{2}$/.test(day || "") ? formatDate(`${day}T12:00:00+05:30`) : day);
/** The server's message for a failed request, or `fallback`. */
export const errorText = (error, fallback) => error?.response?.data?.message || fallback;

/** Downloads a CSV (or any file) from the CTR API. Returns an error message, or "". */
export async function downloadFile(path, filename, fallback = "Could not download the file. Try again.") {
  try {
    const { data } = await API.get(path, { responseType: "blob" });
    const url = URL.createObjectURL(new Blob([data], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return "";
  } catch (error) {
    // A failed blob request carries its JSON message as a Blob.
    try { const body = JSON.parse(await error?.response?.data?.text?.()); if (body?.message) return body.message; } catch { /* not JSON */ }
    return fallback;
  }
}

/** Why "Verify now" is off right now, or "". */
export function verifyBlock(run, runError) {
  if (run.setup) return run.setup;
  if (runError) return "Verification status is unavailable. Retry above.";
  if (run.status === "loading") return "Checking whether a run is in progress…";
  if (run.status === "running") return "A run is in progress. Results refresh when it finishes.";
  return "";
}
