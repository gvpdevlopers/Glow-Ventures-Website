// Helpers the billing screens share.

export const STATUS_LABELS = { new: "New", reviewed: "Reviewed" };

const dateTime = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
const dateOnly = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
export const formatDateTime = (value) => (value ? dateTime.format(new Date(value)) : "");
export const formatDate = (value) => (value ? dateOnly.format(new Date(value)) : "");

/** The answers under a response's title in a list: the next few text answers, in form order. */
export const secondaryAnswers = (response, fields, count = 2) => fields
  .filter((field) => ["text", "textarea", "email", "phone"].includes(field.type))
  .map((field) => String(response.answers?.[field.id] ?? "").split("\n")[0].trim())
  .filter((value) => value && value !== response.title)
  .slice(0, count);

/** Every answer as "Label: value" lines, for pasting into an invoice or a message. */
export const detailsText = (response) => response.fields
  .filter((field) => String(response.answers?.[field.id] ?? "").trim())
  .map((field) => `${field.label}: ${String(response.answers[field.id]).replace(/\n+/g, ", ")}`)
  .join("\n");

/** Same in the current month (India time) as `now`. */
export const isThisMonth = (value, now = new Date()) => {
  const month = (date) => new Intl.DateTimeFormat("en-IN", { month: "numeric", year: "numeric", timeZone: "Asia/Kolkata" }).format(date);
  return month(new Date(value)) === month(now);
};

/** A shorter description of a browser's user agent, for the acceptance record. */
export const describeDevice = (agent = "") => {
  const browser = /Edg\//.test(agent) ? "Edge" : /OPR\//.test(agent) ? "Opera" : /SamsungBrowser/.test(agent) ? "Samsung Internet"
    : /Chrome\//.test(agent) ? "Chrome" : /Firefox\//.test(agent) ? "Firefox" : /Safari\//.test(agent) ? "Safari" : "";
  const system = /iPhone|iPad/.test(agent) ? "iOS" : /Android/.test(agent) ? "Android" : /Windows/.test(agent) ? "Windows"
    : /Mac OS X/.test(agent) ? "macOS" : /Linux/.test(agent) ? "Linux" : "";
  return [browser, system].filter(Boolean).join(" on ") || "Unknown browser";
};
