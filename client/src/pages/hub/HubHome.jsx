import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Check, RefreshCw } from "lucide-react";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import useMediaQuery from "../../hooks/useMediaQuery";
import useUpdated from "../../hooks/useUpdated";
import hubService from "../../services/hubService";
import adminOrderService from "../../services/adminOrderService";
import tasksService from "../../modules/tasks/tasksService";
import { notifyOrderStatusChange } from "../../hooks/useOrderStatusRefresh";
import { withUndo } from "../../utils/undo";
import { canSeeOrderMoney, isHubOwner } from "../../utils/hubAccess";
import AssignedPaymentPins from "../../components/AssignedPaymentPins";
import { EmptyState, ModuleMark, Segmented } from "../../components/dash";
import { formatCompactRupees } from "../../utils/money";
import "./hub-home.css";
import { BASE, EASE, MOVE } from "../../utils/motion";

// Glow Hub home, the overview: what needs this person (one row per kind of work, with its count and
// the one step that clears it), recent activity for owners under it, and orders and collections
// beside it for those who see company money. The top bar already reaches every module, so Home only
// shows what needs a look. Every number comes from a module the person can open; a module that
// fails to answer is said so, never shown as empty.

const TIME_ZONE = "Asia/Kolkata";
const PERIODS = [7, 30, 90].map((value) => ({ value, label: <><span aria-hidden="true">{value}d</span><span className="sr-only">{value} days</span></> }));

const today = () => new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE }).format(new Date());
const rupees = (n) => `${n < 0 ? "−" : ""}₹${Math.round(Math.abs(n || 0)).toLocaleString("en-IN")}`;
const count = (n, one, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
const dayFull = (date) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const dayShort = (date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const MODULE_NAMES = { content: "Content", ranking: "Rankings", relay: "SMM Support", ctr: "CTR Monitor", cashbook: "Cash Book", hr: "HR", tasks: "Tasks", etf: "ETF" };
const settled = (result) => (result?.status === "fulfilled" ? result.value : null);

const ago = (value) => {
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: TIME_ZONE }).format(new Date(value));
};

const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);
// How long a record has waited, in whole days once it is over a day: "Waiting 23 days".
const waited = (value) => {
  if (!value) return "";
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000);
  return days >= 1 ? `Waiting ${days === 1 ? "1 day" : `${days} days`}` : `Placed ${ago(value).replace(/^Just now$/, "just now")}`;
};
const todayIso = () => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date());
// "18:30" -> "6:30 pm"
const clock = (time) => {
  const [hours, minutes] = String(time || "").split(":").map(Number);
  if (!Number.isFinite(hours)) return "";
  return `${((hours + 11) % 12) + 1}:${String(minutes || 0).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
};
const dueText = (date) => {
  if (!date) return "No due day";
  const today = todayIso();
  if (date < today) return `Overdue, was due ${dayShort(date)}`;
  return date === today ? "Due today" : `Due ${dayShort(date)}`;
};

/** One call per module the person has. Returns the live figures by module key. */
async function loadFigures(modules, user) {
  const has = (key) => modules.some((module) => module.key === key);
  const level = (key) => modules.find((module) => module.key === key)?.level;
  const [content, ranking, relay, ctr, cashbook, hr, tasks, etf] = await Promise.allSettled([
    has("content") ? hubService.getContentSummary() : null,
    has("ranking") ? hubService.getRankingSummary() : null,
    has("relay") ? hubService.getRelaySummary() : null,
    has("ctr") && level("ctr") === "manage" ? hubService.getCtrToday() : null,
    has("cashbook") ? hubService.getCashbookSummary() : null,
    has("hr") ? hubService.getHrSummary() : null,
    has("tasks") ? hubService.getTasksSummary() : null,
    has("etf") ? hubService.getEtfSummary() : null,
  ]);
  const isAdmin = user?.role === "admin";
  return {
    // A module that failed this time would look like cleared work, so a partial answer is not counted.
    partial: [content, ranking, relay, ctr, cashbook, hr, tasks, etf].some((result) => result.status === "rejected"),
    // Modules whose work could not be loaded, so the queue can say so instead of looking empty.
    // "setup": the module answered that it is not set up on this server, so trying again won't help.
    failed: Object.entries({ content, relay, ctr, hr, tasks, etf }).filter(([, result]) => result.status === "rejected")
      .map(([key, result]) => ({ key, setup: result.reason?.response?.status === 503 && /not set up/i.test(result.reason?.response?.data?.message || "") }))
      // ETF before its database is added has nothing to count yet: no need to say so on every Home.
      .filter((entry) => !(entry.key === "etf" && entry.setup)),
    content: settled(content) && { ...settled(content), ordersPath: isAdmin ? "/admin/orders?status=pending" : "/staff/orders?status=pending", orderRoot: isAdmin ? "/admin/orders" : "/staff/orders" },
    ranking: settled(ranking),
    relay: settled(relay),
    ctr: settled(ctr),
    cashbook: settled(cashbook),
    hr: settled(hr),
    tasks: settled(tasks),
    etf: settled(etf),
  };
}

/**
 * The first few records behind a waiting count, each with the one step that clears it.
 * kind picks the action in ACTIONS; a record the person may not change is listed without a button.
 */
function waitingRecords(key, figures) {
  const { content, hr, tasks } = figures;
  // title: who or what the record is; detail: the reference and when, on the line below.
  if (key === "assigned") return (content?.assigned || []).map((order) => ({
    id: `assigned:${order.id}`, kind: null, target: order, to: `${content.orderRoot}/${order.id}`,
    title: order.client || order.number || "Order",
    detail: [order.client && order.number, order.service, dueText(order.dueDate)].filter(Boolean).join(" · "),
  }));
  if (key === "reports") return (tasks?.dueReports || []).map((slot) => ({
    id: `report:${slot.key}`, kind: "write", target: slot, to: `/m/tasks?write=${encodeURIComponent(slot.key)}`,
    title: slot.label, detail: slot.state === "missed" ? `Was due at ${clock(slot.due)}` : `Due at ${clock(slot.due)}`,
  }));
  if (key === "orders") return (content?.pending || []).map((order) => ({
    id: `order:${order.id}`, kind: content.canStart ? "start" : null, target: order, to: `${content.orderRoot}/${order.id}`,
    title: order.client || order.number || "Order",
    detail: [order.client && order.number, order.service + (order.services > 1 ? ` +${order.services - 1}` : ""), ago(order.placedAt)].filter(Boolean).join(" · "),
  }));
  if (key === "unassigned") return (content?.unassigned || []).map((order) => ({
    id: `unassigned:${order.id}`, kind: null, target: order, to: `${content.orderRoot}/${order.id}`,
    title: order.client || order.number || "Order",
    detail: [order.client && order.number, order.service, waited(order.placedAt)].filter(Boolean).join(" · "),
  }));
  if (key === "cod") return (content?.cod || []).map((order) => ({
    id: `cod:${order.id}`, kind: null, target: order, to: `${content.orderRoot}/${order.id}?tab=payments`,
    title: order.client || order.number || "Order",
    detail: [order.client && order.number, order.placedAt && `Placed ${ago(order.placedAt).replace(/^Just now$/, "just now")}`].filter(Boolean).join(" · "),
  }));
  if (key === "overdue") return (tasks?.overdueTasks || []).map((task) => ({
    id: `task:${task.id}`, kind: tasks.canUpdate ? "done" : null, target: task, to: `/m/tasks/t/${task.id}`,
    title: task.title, detail: [task.label, `Was due ${dayShort(task.dueDate)}`].filter(Boolean).join(" · "),
  }));
  if (key === "relay") return (figures.relay?.mineList || []).map((request) => ({
    id: `relay:${request.id}`, kind: null, target: request, to: "/m/support?queue=open&assignee=mine",
    title: [request.type, request.customer].filter(Boolean).join(" · ") || `Order ${request.orderId}`,
    detail: [`Order ${request.orderId}`, request.service, request.since && `Raised ${ago(request.since).replace(/^Just now$/, "just now")}`].filter(Boolean).join(" · "),
  }));
  if (key === "etfMine") return (figures.etf?.mineList || []).map((thread) => ({
    id: `etf:${thread.id}`, kind: "reply", target: thread, to: `/m/etf/t/${thread.id}`,
    title: thread.client || thread.subject, detail: [thread.subject, thread.since && `Waiting since ${ago(thread.since).replace(/^Just now$/, "just now")}`].filter(Boolean).join(" · "),
  }));
  if (key === "hr") return (hr?.waiting || []).map((response) => ({
    id: `hr:${response.id}`, kind: "review", target: response, to: `/m/hr/billing/${response.id}`,
    title: [response.reference, response.title].filter(Boolean).join(" · "), detail: `Sent ${ago(response.at).replace(/^Just now$/, "just now")}`,
  }));
  return [];
}

/**
 * What is waiting, most urgent first: the person's own work, then the team's (for people who hand work
 * out). Items at zero are left out. Cleared records count down at once. Each count's link opens the
 * list filtered to exactly what it counts.
 */
function waitingItems(figures, cleared = new Set()) {
  const items = [];
  const { content, relay, ctr, hr, tasks, etf } = figures;

  // label: the count's words; task: one record's kind, for the queue table; short: the strip's words.
  const add = (key, total, one, many, rest, to, module, mark, [shortOne, shortMany] = []) => {
    const all = waitingRecords(key, figures);
    const records = all.filter((record) => !cleared.has(record.id));
    const n = Math.max(0, (total || 0) - (all.length - records.length));
    const phrase = `${n === 1 ? one : many} ${rest}`.trim();
    const short = shortOne ? (n === 1 ? shortOne : shortMany) : capital(phrase);
    if (n) items.push({ key, group: WATCH[key] ? "watch" : "act", count: n, label: capital(phrase), task: capital(`${one} ${rest}`.trim()), short, to, module, mark, records });
  };
  // Yours: work with your name on it, late work first.
  add("reports", tasks?.reportsDue, "report", "reports", "to send", "/m/tasks", "Tasks", "tasks", ["Report to send", "Reports to send"]);
  add("overdue", tasks?.overdue, "overdue task", "overdue tasks", "of yours", "/m/tasks/board?scope=mine&show=overdue&view=list", "Tasks", "tasks", ["Overdue task", "Overdue tasks"]);
  add("assigned", content?.assignedToMe, "order", "orders", "assigned to you", content && `${content.orderRoot}?assignee=me`, "Content", "content", ["Assigned to you", "Assigned to you"]);
  add("relay", relay?.mine, "support request", "support requests", "assigned to you", "/m/support?queue=open&assignee=mine", "SMM Support", "relay", ["Support request", "Support requests"]);
  add("etfMine", etf?.mine, "client email", "client emails", "given to you", "/m/etf?view=mine", "ETF", "etf", ["Email to answer", "Emails to answer"]);
  add("hr", hr?.newResponses, "billing response", "billing responses", "to review", "/m/hr/billing", "HR", "hr", ["Billing to review", "Billing to review"]);
  // The team's: work nobody has picked up, or that has gone late, for the people who hand it out.
  add("overdueOrders", content?.overdueOrders, "order", "orders", "past the due day", content && `${content.orderRoot}?due=overdue`, "Content", "content", ["Overdue order", "Overdue orders"]);
  add("unassigned", content?.unassignedCount, "order", "orders", "not assigned", content && `${content.orderRoot}?status=open&assignee=none`, "Content", "content", ["Order not assigned", "Orders not assigned"]);
  add("teamOverdue", tasks?.teamOverdue, "overdue task", "overdue tasks", "in the team", "/m/tasks/board?scope=team&show=overdue&view=list", "Tasks", "tasks", ["Overdue team task", "Overdue team tasks"]);
  add("team", tasks?.teamMissed, "missed report", "missed reports", tasks?.teamMissedPeople > 1 ? `from ${tasks.teamMissedPeople} people` : "to follow up", "/m/tasks/team", "Tasks", "tasks", ["Missed team report", "Missed team reports"]);
  add("blocked", tasks?.blocked, "blocked task", "blocked tasks", "in the team", "/m/tasks/board?scope=team&show=blocked&view=list", "Tasks", "tasks", ["Blocked task", "Blocked tasks"]);
  add("relayAction", relay?.canManage ? relay?.needAction : 0, "support request", "support requests", "needing action", "/m/support?queue=action", "SMM Support", "relay", ["Support request", "Support requests"]);
  add("relayNone", relay?.canManage ? relay?.unassigned : 0, "open support request", "open support requests", "not assigned", "/m/support?queue=open&assignee=none", "SMM Support", "relay", ["Support not assigned", "Support not assigned"]);
  add("etfOverdue", etf?.canReply ? etf?.overdue : 0, "client email", "client emails", `waiting over ${etf?.replyHours || 24} h`, "/m/etf?view=overdue", "ETF", "etf", ["Overdue email", "Overdue emails"]);
  add("cod", content?.codToCollect, "cash or cheque payment", "cash or cheque payments", "to collect", "/admin/cod?filter=pending", "Content", "content", ["Payment to collect", "Payments to collect"]);
  add("enquiries", content?.newEnquiries, "website enquiry", "website enquiries", "to answer", "/admin/enquiries?status=new", "Enquiries", "content", ["New enquiry", "New enquiries"]);
  add("ctr", ctr?.pending, "CTR check", "CTR checks", "to verify", "/m/ctr", "CTR Monitor", "ctr", ["CTR check", "CTR checks"]);
  return items;
}

// The one-click step for each kind of record, sent only when its Undo toast closes.
// A "link" step opens the right screen instead, ready to fill in.
const ACTIONS = {
  write: { label: "Write report", link: true },
  start: { label: "Start", done: (order) => `${order.number || "Order"} started.`,
    send: (order, { staffMode }) => adminOrderService.updateOrderStatus(order.id, "in_progress", staffMode, { expectedStatus: "pending" }), after: notifyOrderStatusChange },
  done: { label: "Mark done", done: (task) => `${task.label} marked done.`,
    send: (task) => tasksService.updateTask(task.id, task.version, { status: "done" }) },
  reply: { label: "Reply", link: true },
  // A billing response is read before it is marked reviewed, so Review opens it.
  review: { label: "Review", link: true },
};
/** The step for a row with no one-click action, named for what the person will do there. */
const OPEN_LABEL = { unassigned: "Assign", cod: "Open payment", enquiries: "Reply", overdueOrders: "Review", teamOverdue: "Review", blocked: "Review", relayAction: "Review", relayNone: "Assign", team: "Follow up", ctr: "Verify", etfOverdue: "Reply" };
const openLabel = (key) => OPEN_LABEL[key] || "Open";

/**
 * A number that rolls to its new value: down when work is cleared, up when more arrives.
 * The first value shows still; screen readers get the plain number.
 */
function Ticker({ value, className = "" }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  const [direction, setDirection] = useState(0);
  if (value !== shown) { setDirection(value < shown ? -1 : 1); setShown(value); }
  const shift = (d, side) => (reduce ? { opacity: 0 } : { opacity: 0, y: `${d * side * 60}%` });
  return <span className={`hh-ticker ${className}`}>
    <span className="sr-only">{value.toLocaleString("en-IN")}</span>
    <AnimatePresence initial={false} mode="popLayout" custom={direction}>
      <motion.span key={value} aria-hidden="true" className="hh-ticker__n" custom={direction}
        variants={{ enter: (d) => shift(d, -1), center: { opacity: 1, y: 0 }, exit: (d) => shift(d, 1) }}
        initial="enter" animate="center" exit="exit" transition={{ duration: MOVE, ease: EASE }}>
        {value.toLocaleString("en-IN")}
      </motion.span>
    </AnimatePresence>
  </span>;
}



// The page's head: its name, today's date and a Refresh that also keeps the figures fresh on its own.
function PageHead({ onRefresh, busy, ready, summary }) {
  const { label, refresh } = useUpdated({ onRefresh, busy, auto: ready });
  return <header className="hh-head">
    {/* The top bar already says Home; the name stays for screen readers. */}
    <h1 className="sr-only">Overview</h1>
    <div className="hh-head__meta">
      <p className="hh-head__date">{today()}{summary ? <span className="hh-head__summary"> · {summary}</span> : null}</p>
      <button type="button" className="hh-head__refresh" onClick={refresh} disabled={busy || !ready} aria-busy={busy || undefined} title={ready ? label : undefined}>
        <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" className={busy ? "hh-spin" : undefined} />Refresh
      </button>
      {ready && <span className="sr-only" aria-live="polite">{label}</span>}
    </div>
  </header>;
}

const SWIPE_AT = 80;

/* On touch screens a record can be swiped left to take its action; the button stays for everyone. */
function SwipeRow({ record, onAct, children }) {
  const dragged = useRef(false);
  const [armed, setArmed] = useState(false);
  return <div className="hh-swipe">
    <span className={`hh-swipe__reveal${armed ? " is-armed" : ""}`} aria-hidden="true"><Check size={15} />{ACTIONS[record.kind].label}</span>
    <motion.div className="hh-swipe__row" drag="x" dragDirectionLock dragConstraints={{ left: -120, right: 0 }} dragElastic={0.08} dragSnapToOrigin
      style={{ touchAction: "pan-y" }}
      onDragStart={() => { dragged.current = true; }}
      onDrag={(_, info) => setArmed(info.offset.x <= -SWIPE_AT)}
      onDragEnd={(_, info) => { setArmed(false); if (info.offset.x <= -SWIPE_AT) onAct(record); setTimeout(() => { dragged.current = false; }, 0); }}
      onClickCapture={(event) => { if (dragged.current) { event.preventDefault(); event.stopPropagation(); } }}>
      {children}
    </motion.div>
  </div>;
}

/**
 * The team's work that needs watching rather than a step from you: one line of counts under the list.
 * Everything else is "Act today", with one row each.
 */
const WATCH = {
  teamOverdue: ["overdue task", "overdue tasks"], team: ["missed report", "missed reports"], blocked: ["blocked task", "blocked tasks"],
  relayAction: ["support request needs action", "support requests need action"],
};
// "Orders not assigned" → "orders not assigned"; a name like "CTR checks" keeps its capitals.
const lowerFirst = (text) => (/^[A-Z]{2}/.test(text) ? text : text.charAt(0).toLowerCase() + text.slice(1));

/** One short fact about the oldest or latest record behind a row, instead of its full reference. */
function rowFact(row) {
  const { item, record } = row;
  const target = record?.target;
  if (!target) return item.module;
  const many = item.count > 1;
  const who = target.client || target.customer || target.number;
  if (item.key === "unassigned" && target.placedAt) return `${many ? "Oldest" : "From"} ${who ? `${who}, ` : ""}${lowerFirst(waited(target.placedAt))}`;
  if (item.key === "cod") return `${many ? "Oldest" : "From"} ${who || "a client"}, placed ${ago(target.placedAt).replace(/^Just now$/, "just now")}`;
  if (item.key === "hr") return `${many ? "Latest" : ""} ${record.title}, sent ${ago(target.at).replace(/^Just now$/, "just now")}`.trim();
  if (item.key === "orders" || item.key === "assigned") return `${many ? "Next" : ""} ${who || "Order"}${target.service ? ` · ${target.service}` : ""}`.trim();
  return [record.title, record.detail].filter(Boolean).join(" · ");
}

/** The day in one line: the three biggest things waiting. */
function daySummary(items) {
  return items.filter((item) => item.group === "act").slice(0, 3).map((item) => `${item.count.toLocaleString("en-IN")} ${lowerFirst(item.label)}`).join(" · ");
}

/** The queue's rows: one per kind of work, its first record when there is one, and how many more wait. */
function queueRows(items) {
  return items.map((item) => {
    const record = item.records[0];
    const more = record ? item.count - 1 : 0;
    return record ? { id: record.id, item, record, title: record.title, detail: record.detail, to: record.to, more }
      : { id: `kind:${item.key}`, item, title: item.label, to: item.to, more: 0 };
  });
}

function QueueAction({ row, onAct, first }) {
  const { item, record } = row;
  const action = record?.kind ? ACTIONS[record.kind] : null;
  const name = action ? action.label : openLabel(item.key);
  const label = `${name}: ${row.title}`;
  // The first row's step is the one filled button; one-click steps stay buttons, the rest are quiet links.
  if (action && !action.link) return <button type="button" className={`dashboard-action dashboard-action--${first ? "primary" : "secondary"} hh-qrow__act`} onClick={() => onAct(record)} aria-label={label}>{name}</button>;
  if (first) return <Link to={row.to} className="dashboard-action dashboard-action--primary hh-qrow__act" aria-label={label}>{name}</Link>;
  return <Link to={row.to} className="hh-qrow__go" aria-label={label}>{name}<ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" /></Link>;
}

// Act today: one row per kind of waiting work ("4 orders not assigned"), one fact about its oldest record,
// and the one step that clears it. Rows read top to bottom from the person's own work to the team's.
/**
 * Staff Home, beside the list: the person's own work in each module, each figure a link to the
 * screen that lists it. Only figures the modules already send for Home.
 */
function MyWork({ figures, user, loading }) {
  const rows = [];
  const tasks = figures.tasks, content = figures.content, relay = figures.relay, etf = figures.etf;
  if (tasks) {
    rows.push({ key: "tasks", label: "Open tasks", value: tasks.open, to: "/m/tasks/board?scope=mine",
      note: tasks.overdue ? `${tasks.overdue} overdue` : tasks.dueToday ? `${tasks.dueToday} due today` : "Nothing overdue", tone: tasks.overdue ? "danger" : undefined });
    if (tasks.reportsToday) rows.push({ key: "reports", label: "Reports today", value: `${tasks.reportsSent}/${tasks.reportsToday}`, to: "/m/tasks",
      note: tasks.reportsDue ? `${tasks.reportsDue} to send now` : "All sent so far", tone: tasks.reportsDue ? "warning" : undefined });
  }
  if (content && user?.role === "employee") rows.push({ key: "orders", label: "Your orders", value: content.assignedToMe ?? 0, to: "/staff/orders",
    note: content.assigned?.[0] ? `Next: ${content.assigned[0].number}${content.assigned[0].dueDate ? `, due ${content.assigned[0].dueDate.slice(8, 10)}/${content.assigned[0].dueDate.slice(5, 7)}` : ""}` : "None open" });
  if (relay) rows.push({ key: "relay", label: "Support requests", value: relay.mine ?? 0, to: "/m/support", note: relay.needAction ? `${relay.needAction} need action` : "None waiting" });
  if (etf?.canReply) rows.push({ key: "etf", label: "Client emails", value: etf.needsReply ?? 0, to: "/m/etf",
    note: etf.mine ? `${etf.mine} given to you` : etf.overdue ? `${etf.overdue} overdue` : "None overdue", tone: etf.overdue ? "warning" : undefined });
  const cleared = [tasks?.clearedToday, content?.clearedToday, relay?.clearedToday].reduce((sum, value) => sum + (Number(value) || 0), 0);
  return <section className="hh-panel hh-work" aria-labelledby="hh-work-title">
    <div className="hh-panel__head"><h2 id="hh-work-title">Your work</h2>{!loading && <span className="hh-work__cleared">{cleared ? `${cleared} done today` : "Nothing finished yet today"}</span>}</div>
    {loading ? <div className="hh-work__loading" role="status" aria-label="Loading your work"><span className="hub-skeleton" /><span className="hub-skeleton" /><span className="hub-skeleton" /></div>
      : <ul className="hh-work__list">{rows.map((row) => <li key={row.key}><Link to={row.to} className="hh-work__row">
        <span className="hh-work__label">{row.label}<small data-tone={row.tone}>{row.note}</small></span>
        <strong className="hh-work__value">{row.value}</strong><ArrowRight size={15} aria-hidden="true" />
      </Link></li>)}</ul>}
  </section>;
}

function Queue({ items, loading, cleared, onAct, onRefresh, refreshing, failed = [] }) {
  const reduce = useReducedMotion();
  const touch = useMediaQuery("(pointer: coarse)");
  // The tick only animates when the list empties while you watch, not when Home opens already clear.
  const [hadItems, setHadItems] = useState(false);
  if (items.length && !hadItems) setHadItems(true);
  const celebrate = hadItems && !items.length && !reduce;
  const rows = queueRows(items.filter((item) => item.group === "act"));
  const watch = items.filter((item) => item.group === "watch");
  const firstAct = rows[0]?.id;
  return <section className="hh-queue hh-panel" aria-labelledby="hh-queue-title">
    <div className="hh-sec__head">
      <h2 id="hh-queue-title" className="hh-sec__title hub-title">Act today</h2>
      {!loading && cleared > 0 && <p className="hh-sec__note" aria-live="polite">{count(cleared, "thing")} cleared today</p>}
    </div>
    {loading ? <div className="hh-skeleton" role="img" aria-label="Loading">{[0, 1, 2, 3].map((index) => <span key={index} className="hub-skeleton" />)}</div>
      : rows.length || watch.length ? <>
        {rows.length > 0 && <ul className="hh-qlist">
        <AnimatePresence initial={false}>
          {rows.map((row) => {
            const swipe = touch && row.record?.kind && !ACTIONS[row.record.kind].link;
            const cells = <>
              <span className="hh-qrow__body">
                {/* The count opens the full list; the fact names the oldest or next record. */}
                <Link to={row.item.to || row.to} className="hh-qrow__details" draggable={false}>
                  <span className="hh-qrow__title"><Ticker value={row.item.count} className="hh-qrow__count" /> {lowerFirst(row.item.label)}</span>
                  <span className="hh-qrow__detail">{rowFact(row)}</span>
                </Link>
              </span>
              <QueueAction row={row} onAct={onAct} first={row.id === firstAct} />
            </>;
            return <motion.li key={row.id} layout={!reduce} className="hh-qrow-wrap"
              exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0, transition: { duration: BASE, ease: EASE } }}>
              {swipe ? <SwipeRow record={row.record} onAct={onAct}><div className="hh-qrow">{cells}</div></SwipeRow> : <div className="hh-qrow">{cells}</div>}
            </motion.li>;
          })}
        </AnimatePresence>
        </ul>}
        {watch.length > 0 && <div className="hh-watch">
          <h3 className="hh-watch__title">The team</h3>
          <ul className="hh-watch__list">
            {watch.map((item) => <li key={item.key}><Link to={item.to}><strong>{item.count.toLocaleString("en-IN")}</strong> {item.count === 1 ? WATCH[item.key][0] : WATCH[item.key][1]}</Link></li>)}
          </ul>
        </div>}
      </>
        : failed.length ? null : <div className="hh-queue__clear">
          <motion.span className="hh-queue__tick" initial={celebrate ? { scale: 0.4, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}>
            <Check size={16} strokeWidth={2.2} aria-hidden="true" />
          </motion.span>
          <p><strong>You're all caught up.</strong> New orders, requests and responses show up here.</p>
        </div>}
    {!loading && failed.length > 0 && <ul className="hh-queue__failed" role="status">
      {failed.map((entry) => <li key={entry.key}>
        <ModuleMark module={entry.key} />
        <p>{entry.setup ? `${MODULE_NAMES[entry.key]} isn't set up on this server yet, so its work isn't shown.` : `Couldn't load ${MODULE_NAMES[entry.key]}, so its work isn't counted here.`}</p>
        {!entry.setup && <button type="button" className="hh-link" onClick={onRefresh} disabled={refreshing}>Try again</button>}
      </li>)}
    </ul>}
  </section>;
}

/** A running total, so this period and the one before can share one honest line. */
const runningTotal = (rows = []) => { let sum = 0; return rows.map((row) => (sum += row.value || 0)); };

/** Three even steps above zero that cover the top value: 1, 2, 2.5 or 5 times a power of ten. */
function axisSteps(top) {
  if (!(top > 0)) return [0, 1, 2, 3];
  const raw = top / 3;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].find((n) => n * power >= raw) * power;
  return [0, step, step * 2, step * 3];
}
/** Axis words in lakh and crore, without the rupee sign: "2.5L", "1.2Cr", "40k". */
const axisLabel = (value) => {
  if (!value) return "0";
  if (value >= 1e7) return `${(value / 1e7).toFixed(1)}Cr`;
  if (value >= 1e5) return `${(value / 1e5).toFixed(1)}L`;
  if (value >= 1e3) return `${Math.round(value / 1e3)}k`;
  return String(Math.round(value));
};

// The period's order value building up day by day, the period before as a dashed line on the same
// scale. Pointing at it shows that day's running total.
function MoneyChart({ series, now, before, label }) {
  const [at, setAt] = useState(null);
  const ticks = axisSteps(Math.max(...now, ...(before || []), 0));
  const top = ticks[3] || 1;
  const W = 300, H = 120;
  const x = (index, length) => (length > 1 ? (index / (length - 1)) * W : 0);
  const y = (value) => H - (value / top) * H;
  const points = (values) => values.map((value, index) => `${x(index, values.length).toFixed(1)},${y(value).toFixed(1)}`).join(" ");
  const last = now.length - 1;
  const point = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    setAt(Math.max(0, Math.min(last, Math.round(((event.clientX - box.left) / box.width) * last))));
  };
  const shown = at ?? null;
  return <figure className="hh-chart">
    <div className="hh-chart__plot-row">
      <ul className="hh-chart__y" aria-hidden="true">{[...ticks].reverse().map((tick) => <li key={tick}>{axisLabel(tick)}</li>)}</ul>
      <div className="hh-chart__plot" onPointerMove={point} onPointerDown={point} onPointerLeave={() => setAt(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
          {ticks.slice(1).map((tick) => <line key={tick} className="hh-chart__grid" x1="0" x2={W} y1={y(tick)} y2={y(tick)} vectorEffect="non-scaling-stroke" />)}
          <line className="hh-chart__base" x1="0" x2={W} y1={H} y2={H} vectorEffect="non-scaling-stroke" />
          {before?.length > 1 && <polyline className="hh-chart__before" points={points(before)} vectorEffect="non-scaling-stroke" />}
          <polyline className="hh-chart__now" points={points(now)} vectorEffect="non-scaling-stroke" />
          {shown != null && <line className="hh-chart__cross" x1={x(shown, now.length)} x2={x(shown, now.length)} y1="0" y2={H} vectorEffect="non-scaling-stroke" />}
        </svg>
        <span className="hh-chart__dot" aria-hidden="true" style={{ left: `${(x(shown ?? last, now.length) / W) * 100}%`, top: `${(y(now[shown ?? last]) / H) * 100}%` }} />
        {shown != null && <div className="hh-chart__tip" role="status" data-side={shown > last / 2 ? "left" : "right"} style={{ left: `${(x(shown, now.length) / W) * 100}%` }}>
          <span>{dayShort(series[shown].date)}</span>
          <strong>{rupees(now[shown])}</strong>
          {before?.[shown] != null && <span>Before: {rupees(before[shown])}</span>}
        </div>}
      </div>
    </div>
    <div className="hh-chart__x" aria-hidden="true"><span>{dayFull(series[0].date)}</span><span>{dayFull(series[last].date)}</span></div>
    {before?.length > 1 && <figcaption className="hh-chart__legend" aria-hidden="true">
      <span><i className="hh-chart__key" />This period</span><span><i className="hh-chart__key hh-chart__key--before" />Previous period</span>
    </figcaption>}
  </figure>;
}

// Below this many orders a percentage says more about the small base than the change, and a running
// total is one or two steps rather than a trend, so the card shows plain figures instead.
const MIN_ORDERS = 5;
const changeText = (now, before) => {
  if (!Number.isFinite(now) || !Number.isFinite(before) || before === 0) return null;
  const change = Math.round(((now - before) / Math.abs(before)) * 100);
  return change === 0 ? "No change" : `${change > 0 ? "+" : "\u2212"}${Math.abs(change)}%`;
};

// Money: the period's order value against the period before, the running total as a chart, and
// how much of it is collected and still to come in.
function MoneyIn({ overviewPath, cash, days, setDays }) {
  const load = useCallback(() => hubService.getContentInsights(days), [days]);
  const { data, loading, error, reload } = useAsyncResource(load, { errorMessage: "Couldn't load the order figures." });
  const series = data?.series || [];
  const totals = data?.totals || { orders: 0, value: 0, collected: 0 };
  const previous = data?.previous || {};
  const ranked = [...series].sort((a, b) => b.value - a.value);
  const best = ranked[0]?.value > 0 && ranked[0].value > (ranked[1]?.value || 0) ? ranked[0] : null;
  const summary = data ? `${count(totals.orders, "order")} worth ${rupees(totals.value)} in the last ${days} days${previous.value ? `, against ${rupees(previous.value)} in the ${days} days before` : ""}.${best ? ` Best day: ${dayFull(best.date)}, ${rupees(best.value)}.` : ""}` : "";
  const trend = series.length > 1 && totals.orders >= MIN_ORDERS;
  const change = (previous.orders || 0) >= MIN_ORDERS ? changeText(totals.value, previous.value) : null;
  const orders = count(totals.orders, "order");

  return <section className="hh-money hh-panel" aria-labelledby="hh-money-title">
    <div className="hh-sec__head">
      <h2 id="hh-money-title" className="hh-sec__title hub-title">Money</h2>
      <Segmented label="Period" value={days} onChange={setDays} options={PERIODS} />
    </div>
    {error && !data ? <p role="alert" className="hh-error">{error} <button type="button" onClick={() => reload()}>Try again</button></p>
      : loading && !data ? <div className="hh-money__skeleton" role="img" aria-label="Loading">{[0, 1, 2, 3].map((index) => <span key={index} className="hub-skeleton" />)}</div>
        : <>
          <div className="hh-money__figure">
            <p className="hh-money__label">Ordered</p>
            <p className="hh-money__value hub-figure-l">{formatCompactRupees(totals.value)}</p>
            <p className="hh-money__change">
              {change ? <><strong>{change}</strong> vs the previous {days} days, {orders}</>
                : previous.value ? `${orders}, against ${formatCompactRupees(previous.value)} in the previous ${days} days`
                  : `${orders} in the last ${days} days`}
            </p>
          </div>
          {trend ? <MoneyChart series={series} now={runningTotal(series)} before={data.previousSeries ? runningTotal(data.previousSeries) : undefined} label={summary} />
            : !totals.orders ? <p className="hh-money__empty">No orders in the last {days} days yet.</p> : null}
          {totals.value > 0 && <div className="hh-money__paid">
            {/* How much of what was ordered has come in: one bar, the two amounts under it. */}
            <span className="hh-money__bar" role="img" aria-label={`${Math.round((totals.collected / totals.value) * 100)}% collected`}>
              <span style={{ width: `${Math.min(100, (totals.collected / totals.value) * 100)}%` }} />
            </span>
            <dl className="hh-money__split">
              <div><dt>Collected</dt><dd className="hub-figure-s">{formatCompactRupees(totals.collected)}</dd></div>
              <div><dt>To collect</dt><dd className="hub-figure-s">{formatCompactRupees(Math.max(0, totals.value - totals.collected))}</dd></div>
            </dl>
          </div>}
          <p className="hh-money__scope">Orders placed in the last {days} days, cancelled ones left out.</p>
          {cash && <Link to="/m/cashbook" className="hh-money__cash"><span>Cash in the box</span><strong>{formatCompactRupees(cash.left)}</strong></Link>}
          <Link to={overviewPath} className="hh-money__foot"><span>Open full overview</span><ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" /></Link>
        </>}
  </section>;
}

/**
 * What sold in the same period as Money: the top services by value, each with a bar against the best,
 * then returning clients and the usual time to complete. All from the orders placed in the period.
 */
function TopServices({ days, ordersPath }) {
  const load = useCallback(() => hubService.getContentBreakdown(days), [days]);
  const { data, loading, error } = useAsyncResource(load, { errorMessage: "Couldn't load what sold." });
  if (error && !data) return null;
  const rows = (data?.topServices || []).slice(0, 4);
  const top = Math.max(1, ...rows.map((row) => row.value));
  const clients = data?.clients || { total: 0, returning: 0 };
  const turnaround = data?.turnaround || { completed: 0, medianDays: null };
  return <section className="hh-sold hh-panel" aria-labelledby="hh-sold-title">
    <div className="hh-sec__head">
      <h2 id="hh-sold-title" className="hh-sec__title hub-title">Top services</h2>
      <span className="hh-sec__note">Last {days} days</span>
    </div>
    {loading && !data ? <div className="hh-skeleton" role="img" aria-label="Loading">{[0, 1, 2].map((index) => <span key={index} className="hub-skeleton" />)}</div>
      : !rows.length ? <p className="hh-money__empty">No orders in the last {days} days yet.</p>
        : <ol className="hh-sold__list">
          {rows.map((row) => <li key={row.name}>
            <div className="hh-sold__line"><span className="hh-sold__name">{row.name}</span><span className="hh-sold__value">{formatCompactRupees(row.value)}</span></div>
            <span className="hh-sold__bar" aria-hidden="true"><span style={{ width: `${Math.max(3, (row.value / top) * 100)}%` }} /></span>
            <span className="hh-sold__note">{count(row.orders, "order")}</span>
          </li>)}
        </ol>}
    {data && clients.total > 0 && <dl className="hh-money__split hh-sold__facts">
      <div><dt>Returning clients</dt><dd className="hub-figure-s">{clients.returning} of {clients.total}</dd></div>
      <div><dt>Time to complete</dt><dd className="hub-figure-s">{turnaround.medianDays === null ? "—" : count(Math.round(turnaround.medianDays), "day")}</dd></div>
    </dl>}
    <Link to={ordersPath} className="hh-money__foot"><span>See all orders</span><ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" /></Link>
  </section>;
}

const names = (list) => (list.length > 2 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list.join(" and "));
const dayOf = (value) => new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE }).format(new Date(value));

/** Log entries as lines: back-to-back entries by one person, of one kind, on one day, become one line. */
function activityLines(entries) {
  const lines = [];
  for (const entry of entries) {
    const last = lines.at(-1);
    if (last && last.actor === entry.actorName && last.action === entry.action && !entry.targetName && dayOf(last.at) === dayOf(entry.createdAt)) {
      last.times += 1;
      for (const name of entry.details?.to || []) if (!last.to.includes(name)) last.to.push(name);
      continue;
    }
    lines.push({ id: entry._id, actor: entry.actorName, action: entry.action, label: entry.label, target: entry.targetName, title: entry.details?.title, to: [...(entry.details?.to || [])], at: entry.createdAt, times: 1 });
  }
  return lines;
}

/** What the person did, in words: names the people a task went to, and how many times. */
function activityText(line) {
  if (line.action === "tasks.assigned" && line.to.length) {
    return line.times > 1 ? `gave ${line.times} tasks to ${names(line.to)}` : <>gave {names(line.to)} a task{line.title ? <>: <span className="hh-activity__target">{line.title}</span></> : null}</>;
  }
  const text = line.label.charAt(0).toLowerCase() + line.label.slice(1);
  if (line.times > 1) return `${text} (${line.times} times)`;
  return <>{text}{line.target ? <>: <span className="hh-activity__target">{line.target}</span></> : null}</>;
}

function RecentActivity() {
  const load = useCallback(() => hubService.getActivity({ page: 1 }), []);
  const { data, loading } = useAsyncResource(load, { errorMessage: "Couldn't load recent activity." });
  // Sign-ins, invites and password resets stay in the full log; Home shows the work.
  const lines = activityLines((data?.entries || []).filter((entry) => !String(entry.action || "").startsWith("user."))).slice(0, 5);
  if (!loading && !lines.length) return null;
  return <section className="hh-activity hh-panel" aria-labelledby="hh-activity-title">
    <div className="hh-sec__head">
      <h2 id="hh-activity-title" className="hh-sec__title hub-title">Recent work</h2>
      <Link to="/admin/activity" className="hh-seeall">See all<ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" /></Link>
    </div>
    {loading && !data ? <div className="hh-skeleton" role="img" aria-label="Loading">{[0, 1, 2].map((index) => <span key={index} className="hub-skeleton" />)}</div>
      : <ol className="hh-activity__list">
        {lines.map((line) => <li key={line.id}>
          <span className="hh-activity__avatar" aria-hidden="true">{String(line.actor || "S").charAt(0).toUpperCase()}</span>
          <p><strong>{line.actor || "System"}</strong> {activityText(line)}</p>
          <time dateTime={line.at}>{ago(line.at)}</time>
        </li>)}
      </ol>}
  </section>;
}

export default function HubHome() {
  const { user } = useAuth();
  const load = useCallback(async () => (await hubService.getMyModules()).modules || [], []);
  const { data, loading, error, reload } = useAsyncResource(load, {
    initialData: user?.hub?.modules || [], errorMessage: "Unable to load your modules.",
  });
  const modules = useMemo(() => data || [], [data]);
  const moduleKeys = modules.map((module) => `${module.key}:${module.level}`).sort().join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the person's modules change
  const loadLive = useCallback(async () => ({ ...(await loadFigures(modules, user)), at: new Date() }), [moduleKeys, user?.role]);
  const live = useAsyncResource(loadLive, { initialData: null, errorMessage: "Unable to load the figures." });
  const figures = live.data || {};
  // Records cleared from the list here: hidden at once, sent when their Undo toast closes.
  const [cleared, setCleared] = useState(() => new Set());
  const items = waitingItems(figures, cleared);
  // Cleared today is what the server confirms this person finished today, module by module. A record
  // hidden for its Undo toast is not counted until it is saved, nor is work that left the queue some other way.
  const clearedToday = ["content", "tasks", "hr", "relay"].reduce((sum, key) => sum + (Number(figures[key]?.clearedToday) || 0), 0);
  const staffMode = user?.role !== "admin";
  const reloadLive = live.reload;
  const act = useCallback((record) => {
    const action = ACTIONS[record.kind];
    const toggle = (on) => setCleared((current) => {
      const next = new Set(current);
      if (on) next.add(record.id); else next.delete(record.id);
      return next;
    });
    toggle(true);
    // Keep keyboard focus in the list once the row has gone.
    requestAnimationFrame(() => document.querySelector(".hh-qrow__act, .hh-qrow__details")?.focus({ preventScroll: true }));
    withUndo({
      message: action.done(record.target),
      commit: () => action.send(record.target, { staffMode }),
      undo: () => toggle(false),
      failed: (error) => {
        if (error?.response?.status !== 409) return undefined;
        reloadLive(true);
        return "Someone changed it meanwhile, so the list has been refreshed.";
      },
      done: () => { action.after?.(); reloadLive(true); },
    });
  }, [staffMode, reloadLive]);
  const waitingLoading = live.loading && !live.data;
  // An order changed on another screen or tab: count it down here straight away.
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === "visible") reloadLive(true); };
    const storage = (event) => { if (event.key === "orders:status-changed") refresh(); };
    window.addEventListener("orders:status-changed", refresh);
    window.addEventListener("storage", storage);
    return () => { window.removeEventListener("orders:status-changed", refresh); window.removeEventListener("storage", storage); };
  }, [reloadLive]);
  const showsOrders = modules.some((module) => module.key === "content");
  // Company order money is for owners and managers; everyone else gets their own work.
  const showsMoney = showsOrders && canSeeOrderMoney(user);
  const showsActivity = isHubOwner(user);
  // Staff without company money get their own numbers beside the list instead.
  const showsWork = ["content", "tasks", "relay"].some((key) => modules.some((module) => module.key === key));
  const failed = live.data?.failed || [];
  // One period for Money and Top services.
  const [days, setDays] = useState(30);

  return <div className="hh">
    <PageHead onRefresh={() => live.reload(true)} busy={live.refreshing} ready={Boolean(live.data)} summary={waitingLoading ? "" : daySummary(items)} />

    {error && <p role="alert" className="hh-error">{error} <button type="button" onClick={() => reload()}>Try again</button></p>}
    {!loading && !error && modules.length === 0 && <EmptyState title="No modules yet" description="Ask an admin to give you access to the modules you work in." />}

    {modules.length > 0 && <div className={`hh-grid${showsMoney || showsWork ? "" : " hh-grid--one"}`}>
      <div className="hh-col">
        {showsOrders && user?.role === "employee" && <AssignedPaymentPins />}
        <Queue items={items} loading={waitingLoading} cleared={clearedToday} onAct={act}
          onRefresh={() => live.reload(true)} refreshing={live.refreshing} failed={failed} />
        {/* Top services sits under the list, so the two columns end close together. */}
        {showsMoney && <TopServices days={days} ordersPath={user?.role === "admin" ? "/admin/orders" : "/staff/orders"} />}
      </div>
      {!showsMoney && showsWork && <div className="hh-col"><MyWork figures={figures} user={user} loading={waitingLoading} /></div>}
      {showsMoney && <div className="hh-col">
        <MoneyIn overviewPath={user?.role === "admin" ? "/admin" : "/staff"} cash={figures.cashbook} days={days} setDays={setDays} />
        {showsActivity && <RecentActivity />}
      </div>}
    </div>}
  </div>;
}
