import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Activity, AlarmClock, AtSign, Bell, CheckCheck, ClipboardCheck, CreditCard, FileSignature, Inbox, LifeBuoy, ListChecks, MessageSquare, PackageCheck, ShoppingBag, SquareCheckBig } from "lucide-react";
import { toast } from "sonner";
import hubService from "../../services/hubService";
import orderService from "../../services/orderService";
import "../../styles/notifications.css";
import { EASE, FAST } from "../../utils/motion";
import { SkeletonText } from "../dash/Skeleton";

const POLL_MS = 60_000;
const ICONS = { content: ShoppingBag, relay: LifeBuoy, hr: FileSignature, tasks: SquareCheckBig, etf: AtSign };
// Client items say what changed on their order, so the icon follows the kind of change.
const KIND_ICONS = { status: Activity, payment: CreditCard, delivery: PackageCheck, deliverable: ListChecks, message: MessageSquare, review: ClipboardCheck, report: AlarmClock, task: SquareCheckBig };
const CLIENT_SOURCES = [{ key: "orders", load: orderService.getMyNotifications }];
const SOURCES = [
  { key: "content", load: hubService.getContentNotifications },
  { key: "relay", load: hubService.getRelayNotifications },
  { key: "hr", load: hubService.getHrNotifications },
  { key: "tasks", load: hubService.getTasksNotifications },
  { key: "etf", load: hubService.getEtfNotifications },
];

const seenKey = (user) => `glow.notifications.seen.${user?._id || user?.id || user?.username || "me"}`;
const readSeen = (user) => {
  try { return Number(localStorage.getItem(seenKey(user))) || 0; } catch { return 0; }
};
const writeSeen = (user, value) => {
  try { localStorage.setItem(seenKey(user), String(value)); } catch { /* private mode: unread resets on reload */ }
};

const relative = (at) => {
  const minutes = Math.round((Date.now() - new Date(at).getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "Yesterday" : `${days} days ago`;
};
/**
 * Several messages on one record become one line: the newest, with the count in its title
 * ("Asha sent 3 messages"). The newest message's id is kept, so a new one still shows as new.
 */
const collapseMessages = (list) => {
  const seenAt = new Map();
  const out = [];
  for (const item of list) {
    if (item.kind !== "message" || !item.to) { out.push(item); continue; }
    const first = seenAt.get(item.to);
    if (!first) { seenAt.set(item.to, { item, count: 1 }); out.push(item); continue; }
    first.count += 1;
    const title = first.item.title.replace(/ sent (a message|\d+ messages)$/, ` sent ${first.count} messages`);
    Object.assign(first.item, { title });
  }
  return out;
};
const isToday = (at) => new Date(at).toDateString() === new Date().toDateString();

/**
 * The bell in the top bar: new orders (Content), SMM Support requests assigned to you
 * and new billing responses (HR), newest first. Polls every minute and when the
 * tab regains focus; items that arrive while the app is open also show a toast.
 * Read state is kept per person in this browser. Clients get changes the team made to
 * their own orders instead.
 */
export default function NotificationBell({ user }) {
  const keys = useMemo(() => new Set((user?.hub?.modules || []).map((module) => module.key)), [user]);
  const sources = useMemo(() => (user?.role === "client" ? CLIENT_SOURCES : SOURCES.filter((source) => keys.has(source.key))), [keys, user?.role]);
  const [items, setItems] = useState([]);
  const [seen, setSeen] = useState(() => readSeen(user));
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const known = useRef(null);
  const wrapRef = useRef(null);
  const buttonRef = useRef(null);
  const reduce = useReducedMotion();

  const load = useCallback(async () => {
    if (!sources.length) return;
    const results = await Promise.allSettled(sources.map((source) => source.load()));
    const next = collapseMessages(results.flatMap((result) => (result.status === "fulfilled" ? result.value.items || [] : []))
      .filter((item) => item?.id && item.at)
      .sort((a, b) => new Date(b.at) - new Date(a.at)))
      .slice(0, 25);
    // Toast only what arrived since the last check, never the first load.
    if (known.current) {
      const fresh = next.filter((item) => !known.current.has(item.id) && new Date(item.at).getTime() > readSeen(user));
      fresh.slice(0, 3).forEach((item) => toast(item.title, { description: item.detail }));
    }
    known.current = new Set(next.map((item) => item.id));
    setItems(next);
    setLoaded(true);
  }, [sources, user]);

  useEffect(() => {
    let cancelled = false;
    const run = () => { if (!cancelled && document.visibilityState === "visible") load().catch(() => {}); };
    run();
    const timer = window.setInterval(run, POLL_MS);
    window.addEventListener("focus", run);
    return () => { cancelled = true; window.clearInterval(timer); window.removeEventListener("focus", run); };
  }, [load]);

  const unread = items.filter((item) => new Date(item.at).getTime() > seen).length;

  const markAllRead = useCallback(() => {
    const newest = Math.max(Date.now(), ...items.map((item) => new Date(item.at).getTime()));
    writeSeen(user, newest);
    setSeen(newest);
  }, [items, user]);

  const close = useCallback((returnFocus = false) => {
    setOpen(false);
    if (returnFocus) buttonRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (event) => { if (!wrapRef.current?.contains(event.target)) close(); };
    const onKey = (event) => { if (event.key === "Escape") close(true); };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("pointerdown", onPointer); document.removeEventListener("keydown", onKey); };
  }, [open, close]);

  if (!sources.length) return null;

  const today = items.filter((item) => isToday(item.at));
  const earlier = items.filter((item) => !isToday(item.at));
  const group = (title, list) => list.length > 0 && <section key={title} aria-label={title}>
    <h3 className="hub-notes__group">{title}</h3>
    <ul>{list.map((item) => {
      const Icon = KIND_ICONS[item.kind] || ICONS[item.module] || Bell;
      const isNew = new Date(item.at).getTime() > seen;
      return <li key={item.id}>
        <Link to={item.to} className="hub-notes__item" data-new={isNew || undefined} onClick={() => close()}>
          <span className="hub-notes__icon" aria-hidden="true"><Icon size={15} strokeWidth={1.8} /></span>
          <span className="hub-notes__text">
            <span className="hub-notes__title">{item.title}</span>
            {item.detail && <span className="hub-notes__detail">{item.detail}</span>}
          </span>
          <span className="hub-notes__time">{relative(item.at)}</span>
          {isNew && <span className="sr-only">(new)</span>}
        </Link>
      </li>;
    })}</ul>
  </section>;

  return <div className="hub-notes" ref={wrapRef}>
    <button ref={buttonRef} type="button" className="hub-icon-button hub-notes__bell" aria-haspopup="dialog" aria-expanded={open}
      onClick={() => setOpen((value) => !value)}>
      <Bell size={17} strokeWidth={1.75} aria-hidden="true" />
      {/* The name comes from this text, so it never disagrees with the visible badge. */}
      <span className="sr-only">{unread ? `Notifications, ${unread} new` : "Notifications"}</span>
      <AnimatePresence>
        {unread > 0 && <motion.span key="badge" className="hub-notes__badge" aria-hidden="true"
          initial={reduce ? false : { scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: "spring", stiffness: 520, damping: 28 }}>{unread > 9 ? "9+" : unread}</motion.span>}
      </AnimatePresence>
    </button>
    <AnimatePresence>
      {open && <motion.div key="panel" role="dialog" aria-label="Notifications" className="hub-notes__panel"
        tabIndex={-1} ref={(node) => { if (node && !node.contains(document.activeElement)) node.focus({ preventScroll: true }); }}
        initial={reduce ? false : { opacity: 0, y: -6, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={reduce ? undefined : { opacity: 0, y: -4, scale: 0.98 }} transition={{ duration: FAST, ease: EASE }}>
        <div className="hub-notes__head">
          <h2>Notifications</h2>
          <button type="button" className="hub-notes__mark" onClick={markAllRead} disabled={!unread}>
            <CheckCheck size={14} aria-hidden="true" />Mark all read
          </button>
        </div>
        <div className="hub-notes__list">
          {!loaded ? <div className="hub-notes__empty"><SkeletonText lines={3} label="Loading notifications" /></div>
            : items.length === 0 ? <p className="hub-notes__empty"><Inbox size={20} strokeWidth={1.6} aria-hidden="true" />You're all caught up.</p>
            : <>{group("Today", today)}{group("Earlier", earlier)}</>}
        </div>
      </motion.div>}
    </AnimatePresence>
  </div>;
}
