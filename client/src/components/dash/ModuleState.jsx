import { CircleAlert, CloudOff, Inbox, RefreshCw, Wrench } from "lucide-react";
import "./module-state.css";

// One way to say a screen has nothing to show: not set up, can't be reached, failed, or empty.
// Each says what happened, who can fix it and what to do next. Own file (no other dash parts),
// so the framed modules can use it too.

const ICONS = { setup: Wrench, unavailable: CloudOff, error: CircleAlert, empty: Inbox };

function copyFor(kind, { module = "This module", what = "this page", admin = false, missing = [] }) {
  if (kind === "setup") return {
    title: `${module} isn't set up on this server yet`,
    text: "It needs its own database before it can show or save anything.",
    next: admin
      ? missing.length ? `Add ${missing.join(" and ")} to the server settings, restart the API, then try again.` : "Add its server settings, restart the API, then try again."
      : "An admin needs to finish setting it up. Ask them, then try again.",
  };
  if (kind === "unavailable") return {
    title: `Can't reach ${module} right now`,
    text: "Its database didn't answer. It may be restarting.",
    next: "Try again in a minute. If it keeps happening, tell an admin.",
  };
  return {
    title: `Couldn't load ${what}`,
    text: "",
    next: "Try again. If it keeps happening, tell an admin what you were doing.",
  };
}

/**
 * kind: "setup" | "unavailable" | "error" | "empty". title/description replace the standard words;
 * detail is the server's own message (shown for errors); onRetry adds a Try again button; action is
 * any other button or link.
 */
export default function ModuleState({ kind = "error", title, description, detail, onRetry, action, compact = false, ...words }) {
  const Icon = ICONS[kind] || CircleAlert;
  const copy = kind === "empty" ? { title, text: description, next: "" } : copyFor(kind, words);
  // The server's words, unless they only repeat the title ("Couldn't load the month.").
  const plain = (text) => String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
  const showDetail = detail && kind === "error" && plain(detail) !== plain(title || copy.title);
  return <div className="mod-state" data-kind={kind} data-compact={compact || undefined} role={kind === "empty" ? undefined : "alert"}>
    <span className="mod-state__icon" aria-hidden="true"><Icon size={18} strokeWidth={1.75} /></span>
    <p className="mod-state__title">{title || copy.title}</p>
    {(description || copy.text) && <p className="mod-state__text">{description || copy.text}</p>}
    {showDetail && <p className="mod-state__detail">{detail}</p>}
    {copy.next && <p className="mod-state__text">{copy.next}</p>}
    {(onRetry || action) && <div className="mod-state__actions">
      {onRetry && <button type="button" className="mod-state__button" onClick={onRetry}><RefreshCw size={14} aria-hidden="true" />Try again</button>}
      {action}
    </div>}
  </div>;
}
