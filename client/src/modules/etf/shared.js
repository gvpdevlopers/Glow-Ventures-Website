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

/** A saved reply with its blanks filled: {client_name}, {client_first_name}, {mailbox}, {my_name}. */
export function fillTemplate(text, { client, mailbox, me }) {
  const name = client?.name || "";
  const values = { client_name: name || "there", client_first_name: name.split(/\s+/)[0] || "there", mailbox: mailbox || "", my_name: me || "" };
  return String(text || "").replace(/\{(client_name|client_first_name|mailbox|my_name)\}/g, (_, key) => values[key]);
}

export const MAX_ATTACH_BYTES = 10 * 1024 * 1024;
const BLOCKED = /\.(exe|bat|cmd|com|scr|msi|js|jse|vbs|vbe|ps1|jar|lnk|cpl|hta|wsf)$/i;
export const fileSize = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

/** Newly picked files as the server takes them, checked together with those already attached.
 *  Throws a sentence a person can act on. */
export async function readAttachments(files, already = []) {
  const list = [...files];
  if (list.length + already.length > 10) throw new Error("Attach at most 10 files.");
  const blocked = list.find((file) => BLOCKED.test(file.name));
  if (blocked) throw new Error(`${blocked.name} can't be sent: Gmail blocks programs and scripts.`);
  if ([...already, ...list].reduce((sum, file) => sum + file.size, 0) > MAX_ATTACH_BYTES) throw new Error("Attachments can add up to 10 MB. For bigger files, share a Drive link.");
  return Promise.all(list.map((file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, type: file.type, size: file.size, data: String(reader.result).split(",")[1] || "" });
    reader.onerror = () => reject(new Error(`${file.name} couldn't be read.`));
    reader.readAsDataURL(file);
  })));
}
