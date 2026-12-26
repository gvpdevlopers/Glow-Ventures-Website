// How much of today's waiting work has been cleared, per person, kept in localStorage.
// "high" is everything that has waited today: the first total seen, plus every new
// arrival since. Cleared is high minus what is still waiting. It counts from the
// server's totals only, so a record hidden for its Undo toast never inflates it.

const KEY = "glow.home.tally";
const listeners = new Set();
let cache = null;

const istDay = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

function readAll() {
  if (cache) return cache;
  try { cache = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { cache = {}; }
  return cache;
}

function writeAll(next) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* Storage can be disabled; the tally then lasts for this page only. */ }
  listeners.forEach((listener) => listener());
}

/** Today's tally for a person: { high, last }, or null before the first total of the day. */
export function tallyFor(userId) {
  const entry = readAll()[userId];
  return entry && entry.day === istDay() ? entry : null;
}

/** Records the server's waiting total. New arrivals raise high; a lower total means work was cleared. */
export function recordTotal(userId, total) {
  if (!userId || !Number.isFinite(total)) return;
  const day = istDay();
  const entry = tallyFor(userId);
  const next = !entry ? { day, high: total, last: total }
    : total > entry.last ? { day, high: entry.high + (total - entry.last), last: total }
      : { ...entry, last: total };
  if (entry && next.high === entry.high && next.last === entry.last) return;
  writeAll({ [userId]: next, ...Object.fromEntries(Object.entries(readAll()).filter(([id, value]) => id !== userId && value.day === day)) });
}

export function subscribe(listener) {
  listeners.add(listener);
  // Another tab's Home moves the tally too.
  const storage = (event) => { if (event.key === KEY) { cache = null; listener(); } };
  window.addEventListener("storage", storage);
  return () => { listeners.delete(listener); window.removeEventListener("storage", storage); };
}
