// Small helpers the ETF screens share.
export const reason = (error, fallback) => error?.response?.data?.message || fallback;

const sameDay = (a, b) => a.toDateString() === b.toDateString();
/** "10:42 am" today, "Yesterday", then "02 Jan". */
export function mailTime(value) {
  if (!value) return "";
  const date = new Date(value); const now = new Date();
  if (sameDay(date, now)) return date.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, yesterday)) return "Yesterday";
  return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
}
export const fullTime = (value) => (value ? new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "");
export const who = (address) => (address ? address.name || address.email : "");
