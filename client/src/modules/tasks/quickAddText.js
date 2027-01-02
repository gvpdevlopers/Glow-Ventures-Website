// Quick add: "Post the New Year reel tomorrow" → a title and a due day. Only a day word at the end
// counts, so titles that mention a day in the middle stay as written.
const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const shift = (iso, days) => {
  const date = new Date(`${iso}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export function parseQuickTask(text, today) {
  const raw = String(text || "").trim().replace(/\s+/g, " ");
  const match = /^(.*?)[\s,]+(?:(?:by|on|due)\s+)?(today|tonight|tomorrow|tmrw|tmr|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\.?$/i.exec(raw);
  if (!match || !match[1].trim()) return { title: raw, dueDate: "" };
  const word = match[2].toLowerCase();
  let dueDate;
  if (word === "today" || word === "tonight") dueDate = today;
  else if (word.startsWith("tm") || word === "tomorrow") dueDate = shift(today, 1);
  else {
    const target = DAYS.findIndex((day) => day.startsWith(word.slice(0, 3)));
    const now = new Date(`${today}T12:00:00Z`).getUTCDay();
    dueDate = shift(today, ((target - now + 7) % 7) || 7);
  }
  return { title: match[1].trim(), dueDate };
}
