// Reading Gmail's message shapes and writing outgoing mail. No network here.

const header = (message, name) => {
  const wanted = name.toLowerCase();
  return (message?.payload?.headers || []).find((item) => item.name.toLowerCase() === wanted)?.value || "";
};

/** "Asha Rao <asha@client.com>" -> { name: "Asha Rao", email: "asha@client.com" }. */
function parseAddress(value) {
  const text = String(value || "").trim();
  const angled = text.match(/^(.*?)<([^>]+)>\s*$/);
  const email = (angled ? angled[2] : text).trim().toLowerCase();
  const name = angled ? angled[1].trim().replace(/^"|"$/g, "").trim() : "";
  return { name: name || "", email };
}

/** A header holding several addresses, split on the commas between them (not inside quotes). */
function parseAddressList(value) {
  const parts = []; let current = ""; let quoted = false; let angled = false;
  for (const char of String(value || "")) {
    if (char === '"') quoted = !quoted;
    if (char === "<") angled = true;
    if (char === ">") angled = false;
    if (char === "," && !quoted && !angled) { parts.push(current); current = ""; } else current += char;
  }
  parts.push(current);
  return parts.map(parseAddress).filter((address) => address.email.includes("@"));
}

const domainOf = (email) => String(email || "").split("@")[1]?.toLowerCase() || "";
const AUTOMATED = /(^|[._+-])(no-?reply|do-?not-?reply|mailer-daemon|postmaster|bounce[s]?|notifications?|alerts?)([._+-]|@)/i;
const NOT_PRIMARY = new Set(["CATEGORY_PROMOTIONS", "CATEGORY_SOCIAL", "CATEGORY_FORUMS", "CATEGORY_UPDATES", "SPAM", "TRASH"]);

/**
 * One thread from Gmail (metadata format) as the row the Replies list shows.
 * ours: the set of our own domains. A thread is "from a client" when its last message came
 * from outside our domains, sits in the inbox, is a primary-tab message and isn't automated.
 */
function summarizeThread(thread, ours) {
  const messages = (thread.messages || []).filter((message) => !(message.labelIds || []).includes("DRAFT"));
  if (!messages.length) return null;
  if (messages.every((message) => (message.labelIds || []).some((label) => label === "SPAM" || label === "TRASH"))) return null;
  const last = messages[messages.length - 1];
  const first = messages[0];
  const from = parseAddress(header(last, "From"));
  const labels = new Set(last.labelIds || []);
  const external = Boolean(from.email) && !ours.has(domainOf(from.email));
  const inInbox = messages.some((message) => (message.labelIds || []).includes("INBOX"));
  const primary = ![...labels].some((label) => NOT_PRIMARY.has(label));
  const outside = (address) => address.email && !ours.has(domainOf(address.email));
  // The client: the last outside sender, or for mail only we have written, the first outside recipient.
  const lastClient = [...messages].reverse().map((message) => parseAddress(header(message, "From"))).find(outside)
    || messages.flatMap((message) => [...parseAddressList(header(message, "To")), ...parseAddressList(header(message, "Cc"))]).find(outside);
  const lastFromUs = Boolean(from.email) && ours.has(domainOf(from.email));
  return {
    threadId: thread.id,
    subject: (header(first, "Subject") || "(no subject)").slice(0, 300),
    snippet: decodeEntities(last.snippet || "").slice(0, 240),
    lastMessageAt: new Date(Number(last.internalDate) || Date.now()),
    lastFrom: from,
    client: lastClient || null,
    messageCount: messages.length,
    unread: labels.has("UNREAD"),
    fromClient: external && inInbox && primary && !AUTOMATED.test(from.email),
    // We wrote last, to a client: after the follow-up days this shows under Follow up.
    awaitingClient: lastFromUs && Boolean(lastClient) && !AUTOMATED.test(lastClient?.email || ""),
  };
}

function decodeEntities(text) {
  return String(text)
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}

const fromBase64Url = (data) => Buffer.from(String(data || "").replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8");

/** HTML mail as plain text: the hub never shows mail HTML, so nothing in a message can run. */
function htmlToText(html) {
  return decodeEntities(String(html)
    .replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6]|blockquote)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<[^>]+>/g, ""))
    .replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** A full-format message's text and attachment names. */
function messageBody(message) {
  let plain = ""; let html = ""; const attachments = [];
  const walk = (part) => {
    if (!part) return;
    if (part.filename) attachments.push({ name: part.filename.slice(0, 200), size: part.body?.size || 0, id: part.body?.attachmentId || "", type: part.mimeType || "" });
    else if (part.mimeType === "text/plain" && part.body?.data && !plain) plain = fromBase64Url(part.body.data);
    else if (part.mimeType === "text/html" && part.body?.data && !html) html = fromBase64Url(part.body.data);
    (part.parts || []).forEach(walk);
  };
  walk(message.payload);
  const text = (plain || htmlToText(html)).replace(/\r\n/g, "\n").trim();
  return { text: text.slice(0, 100000), attachments };
}

// ---- outgoing ----

const clean = (value) => String(value || "").replace(/[\r\n]+/g, " ").trim();
const encodeWord = (value) => (/^[\x20-\x7e]*$/.test(value) ? value : `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")}?=`);
const formatAddress = ({ name, email }) => (name ? `${encodeWord(`"${clean(name).replace(/"/g, "")}"`)} <${clean(email)}>` : clean(email));

const wrap76 = (base64) => base64.replace(/.{76}/g, "$&\r\n");
const fileName = (name) => encodeWord(clean(name).replace(/["\\]/g, "").slice(0, 200) || "file");

/** The message Gmail's send takes, base64url encoded. Header values can't carry new lines.
 *  attachments: [{ name, type, data: Buffer }] makes it multipart/mixed. */
function buildRaw({ from, to = [], cc = [], subject, text, inReplyTo, references, attachments = [] }) {
  const lines = [
    `From: ${formatAddress(from)}`,
    `To: ${to.map(formatAddress).join(", ")}`,
    ...(cc.length ? [`Cc: ${cc.map(formatAddress).join(", ")}`] : []),
    `Subject: ${encodeWord(clean(subject))}`,
    ...(inReplyTo ? [`In-Reply-To: ${clean(inReplyTo)}`] : []),
    ...(references ? [`References: ${clean(references)}`] : []),
    "MIME-Version: 1.0",
  ];
  const body = wrap76(Buffer.from(String(text || "").replace(/\r?\n/g, "\r\n"), "utf8").toString("base64"));
  if (!attachments.length) {
    lines.push("Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", body);
  } else {
    const boundary = `glowhub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    lines.push(`Content-Type: multipart/mixed; boundary="${boundary}"`, "", `--${boundary}`,
      "Content-Type: text/plain; charset=UTF-8", "Content-Transfer-Encoding: base64", "", body);
    for (const file of attachments) {
      const type = /^[\w.+-]+\/[\w.+-]+$/.test(file.type || "") ? file.type : "application/octet-stream";
      lines.push(`--${boundary}`, `Content-Type: ${type}; name="${fileName(file.name)}"`, `Content-Disposition: attachment; filename="${fileName(file.name)}"`,
        "Content-Transfer-Encoding: base64", "", wrap76(file.data.toString("base64")));
    }
    lines.push(`--${boundary}--`, "");
  }
  return Buffer.from(lines.join("\r\n"), "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const replySubject = (subject) => (/^re:/i.test(subject || "") ? subject : `Re: ${subject || ""}`.trim());

module.exports = { header, parseAddress, parseAddressList, domainOf, summarizeThread, messageBody, htmlToText, buildRaw, replySubject, fromBase64Url };
