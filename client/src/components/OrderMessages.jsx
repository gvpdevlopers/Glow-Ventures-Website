import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { Link2, MessageSquare, Plus, Send, Trash2 } from "lucide-react";
import useAsyncResource from "../hooks/useAsyncResource";
import { validResourceUrl } from "../utils/orderResources";
import OrderResourceAction from "./OrderResourceAction";
import { SkeletonText } from "./dash/Skeleton";

// One conversation per order between the client and the team. Files are shared as
// links (Google Drive, Dropbox, WeTransfer), so nothing is uploaded here.
// `load` returns { messages }; `send(payload)` returns { item }.

const POLL_MS = 30_000;
const MAX_LINKS = 5;
const MAX_BODY = 4000;
const stamp = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const fullStamp = new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeStyle: "short" });

const COPY = {
  client: {
    intro: "Ask a question or share files with the team. Replies show here and in your notifications.",
    empty: "No messages yet. Ask anything about this order and the team will reply here.",
    placeholder: "Write to the team",
  },
  team: {
    intro: "Talk with the client about this order. The client sees team messages as \u201cGlow Ventures team\u201d.",
    empty: "No messages yet. Messages you send here reach the client's order page and notifications.",
    placeholder: "Write to the client",
  },
};

let nextLink = 0;
const blankLink = () => ({ key: `link-${nextLink++}`, label: "", url: "" });

export default function OrderMessages({ orderId, load, send, audience = "client" }) {
  const id = useId();
  const copy = COPY[audience];
  const location = useLocation();
  const sectionRef = useRef(null);
  const threadRef = useRef(null);
  const stickToEnd = useRef(true);
  // The page may pass new functions on every render; only a new order should reload.
  const calls = useRef({ load, send });
  useEffect(() => { calls.current = { load, send }; });
  const loader = useCallback(async () => (await calls.current.load(orderId)).messages || [], [orderId]);
  const { data: messages, setData, loading, error, reload } = useAsyncResource(loader, { initialData: [], errorMessage: "Unable to load the messages." });
  const [body, setBody] = useState("");
  const [links, setLinks] = useState([]);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  // New messages arrive while the page is open: check every 30 seconds while the tab is
  // visible, and straight away when it comes back into view.
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") reload(true); };
    const timer = window.setInterval(refresh, POLL_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => { window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [reload]);

  // Keep the newest message in view unless the reader has scrolled up to read older ones.
  useLayoutEffect(() => {
    const thread = threadRef.current;
    if (thread && stickToEnd.current) thread.scrollTop = thread.scrollHeight;
  }, [messages]);

  // A notification links here with #messages: bring the conversation into view once loaded,
  // and again each time a notification is opened while the page is already showing.
  useEffect(() => {
    if (loading || location.hash !== "#messages") return;
    sectionRef.current?.scrollIntoView({ block: "start" });
  }, [loading, location.hash, location.key]);

  const onScroll = (event) => {
    const thread = event.currentTarget;
    stickToEnd.current = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 48;
  };

  const filledLinks = links.filter((link) => link.url.trim() || link.label.trim());
  const canSend = !sending && (body.trim() || filledLinks.length > 0);

  const submit = async (event) => {
    event?.preventDefault();
    if (!canSend) return;
    if (filledLinks.some((link) => !validResourceUrl(link.url.trim()))) {
      setSendError("Enter a full link starting with https:// for each file, or remove the empty row.");
      return;
    }
    setSending(true);
    setSendError("");
    try {
      const { item } = await calls.current.send(orderId, {
        body: body.trim(),
        links: filledLinks.map((link) => ({ label: link.label.trim(), url: link.url.trim() })),
      });
      stickToEnd.current = true;
      setData((current) => (current.some((message) => message.id === item.id) ? current : [...current, item]));
      setBody("");
      setLinks([]);
    } catch (sendFailure) {
      setSendError(sendFailure.response?.data?.message || "Your message wasn't sent. Check your connection and try again.");
    } finally {
      setSending(false);
    }
  };

  const updateLink = (key, field, value) => setLinks((current) => current.map((link) => (link.key === key ? { ...link, [field]: value } : link)));

  return (
    <section id="messages" ref={sectionRef} className="dash-section order-messages" aria-labelledby={`${id}-title`}>
      <div className="dash-section__head">
        <div className="min-w-0 flex-1">
          <h2 id={`${id}-title`}>Messages</h2>
          <p>{copy.intro}</p>
        </div>
      </div>

      {loading ? <SkeletonText lines={3} label="Loading messages" />
        : error && !messages.length ? <p className="text-sm text-red-700" role="alert">{error} <button type="button" className="underline underline-offset-4" onClick={() => reload()}>Try again</button></p>
        : !messages.length ? <p className="order-messages__empty"><MessageSquare size={16} aria-hidden="true" />{copy.empty}</p>
        : (
          <ol ref={threadRef} onScroll={onScroll} className="order-thread" aria-label="Conversation" tabIndex={0}>
            {messages.map((message) => (
              <li key={message.id} className="order-msg" data-mine={message.mine ? "true" : undefined} data-team={message.fromTeam ? "true" : undefined}>
                <p className="order-msg__meta">
                  <span className="order-msg__author">{message.author}</span>
                  <span aria-hidden="true"> · </span>
                  <time dateTime={message.at} title={fullStamp.format(new Date(message.at))}>{stamp.format(new Date(message.at))}</time>
                </p>
                <div className="order-msg__bubble">
                  {message.body && <p className="order-msg__body">{message.body}</p>}
                  {message.links?.length > 0 && (
                    <div className="order-msg__links">
                      {message.links.map((link, index) => (
                        <OrderResourceAction key={`${link.url}-${index}`} url={link.url} label={link.label || `File link ${index + 1}`}
                          ariaLabel={`Open ${link.label || `file link ${index + 1}`} (opens in a new tab)`} />
                      ))}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}

      <form className="order-composer" onSubmit={submit} aria-label="Send a message" noValidate>
        <label htmlFor={`${id}-body`} className="sr-only">Message</label>
        <textarea id={`${id}-body`} rows={3} maxLength={MAX_BODY} value={body} placeholder={copy.placeholder} disabled={sending}
          aria-describedby={`${id}-hint`} className="order-composer__input"
          onChange={(event) => setBody(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) submit(event); }} />

        {links.length > 0 && (
          <fieldset className="order-composer__links" disabled={sending}>
            <legend className="sr-only">File links</legend>
            {links.map((link, index) => (
              <div key={link.key} className="order-composer__link">
                <div className="min-w-0">
                  <label htmlFor={`${id}-${link.key}-url`} className="order-composer__label">Link {index + 1}</label>
                  <input id={`${id}-${link.key}-url`} type="url" inputMode="url" value={link.url} maxLength={2048} placeholder="https://drive.google.com/…"
                    className="order-composer__field" onChange={(event) => updateLink(link.key, "url", event.target.value)} />
                </div>
                <div className="min-w-0">
                  <label htmlFor={`${id}-${link.key}-label`} className="order-composer__label">Name (optional)</label>
                  <input id={`${id}-${link.key}-label`} value={link.label} maxLength={120} placeholder="e.g. Brand logos"
                    className="order-composer__field" onChange={(event) => updateLink(link.key, "label", event.target.value)} />
                </div>
                <button type="button" className="dashboard-action dashboard-action--secondary order-composer__remove"
                  aria-label={`Remove link ${index + 1}`} onClick={() => setLinks((current) => current.filter((entry) => entry.key !== link.key))}>
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            ))}
          </fieldset>
        )}

        <p id={`${id}-hint`} className="order-composer__hint">
          To share files, add a Google Drive, Dropbox or WeTransfer link that anyone with the link can open. Press Ctrl + Enter to send.
        </p>
        {sendError && <p role="alert" className="text-sm text-red-700">{sendError}</p>}

        <div className="order-composer__actions">
          <button type="button" className="dashboard-action dashboard-action--secondary" disabled={sending || links.length >= MAX_LINKS}
            onClick={() => setLinks((current) => [...current, blankLink()])}>
            {links.length ? <Plus size={15} aria-hidden="true" /> : <Link2 size={15} aria-hidden="true" />}
            {links.length ? "Add another link" : "Add a file link"}
          </button>
          <button type="submit" className="dashboard-action dashboard-action--primary" disabled={!canSend}>
            <Send size={15} aria-hidden="true" />{sending ? "Sending…" : "Send"}
          </button>
        </div>
      </form>
    </section>
  );
}
