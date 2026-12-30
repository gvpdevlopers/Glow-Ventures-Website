import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlarmClock, ArrowRight, ChartNoAxesColumn, Check, ChevronDown, CircleAlert, ClipboardList, Coins, FileText, ListChecks, Package, RefreshCw, Share2, TrendingUp, UserCheck, UserRound, Users } from "lucide-react";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import useMediaQuery from "../../hooks/useMediaQuery";
import useUpdated from "../../hooks/useUpdated";
import hubService from "../../services/hubService";
import adminOrderService from "../../services/adminOrderService";
import tasksService from "../../modules/tasks/tasksService";
import { notifyOrderStatusChange } from "../../hooks/useOrderStatusRefresh";
import { withUndo } from "../../utils/undo";
import { canSeeOrderMoney, isHubOwner, levelLabel } from "../../utils/hubAccess";
import AssignedPaymentPins from "../../components/AssignedPaymentPins";
import { EmptyState, ModuleMark, Segmented } from "../../components/dash";
import { formatCompactRupees } from "../../utils/money";
import "./hub-home.css";
import { BASE, EASE, MOVE } from "../../utils/motion";

// Glow Hub home, the overview: a strip of what needs this person today, the queue as a table with
// one step per row, money in (for those who see it), each module with its live figure, and recent
// activity for owners. Every number comes from a module the person can open; a module that fails
// to answer is said so, never shown as empty.

const TIME_ZONE = "Asia/Kolkata";
const PERIODS = [7, 30, 90].map((value) => ({ value, label: <><span aria-hidden="true">{value}d</span><span className="sr-only">{value} days</span></> }));

const today = () => new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE }).format(new Date());
const rupees = (n) => `${n < 0 ? "−" : ""}₹${Math.round(Math.abs(n || 0)).toLocaleString("en-IN")}`;
const count = (n, one, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
const dayFull = (date) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const dayShort = (date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const MODULE_NAMES = { content: "Content", ranking: "Rankings", relay: "SMM Support", ctr: "CTR Monitor", cashbook: "Cash Book", hr: "HR", tasks: "Tasks" };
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
  const [content, ranking, relay, ctr, cashbook, hr, tasks] = await Promise.allSettled([
    has("content") ? hubService.getContentSummary() : null,
    has("ranking") ? hubService.getRankingSummary() : null,
    has("relay") ? hubService.getRelaySummary() : null,
    has("ctr") && level("ctr") === "manage" ? hubService.getCtrToday() : null,
    has("cashbook") ? hubService.getCashbookSummary() : null,
    has("hr") ? hubService.getHrSummary() : null,
    has("tasks") ? hubService.getTasksSummary() : null,
  ]);
  const isAdmin = user?.role === "admin";
  return {
    // A module that failed this time would look like cleared work, so a partial answer is not counted.
    partial: [content, ranking, relay, ctr, cashbook, hr, tasks].some((result) => result.status === "rejected"),
    // Modules whose work could not be loaded, so the queue can say so instead of looking empty.
    // "setup": the module answered that it is not set up on this server, so trying again won't help.
    failed: Object.entries({ content, relay, ctr, hr, tasks }).filter(([, result]) => result.status === "rejected")
      .map(([key, result]) => ({ key, setup: result.reason?.response?.status === 503 && /not set up/i.test(result.reason?.response?.data?.message || "") })),
    content: settled(content) && { ...settled(content), ordersPath: isAdmin ? "/admin/orders?status=pending" : "/staff/orders?status=pending", orderRoot: isAdmin ? "/admin/orders" : "/staff/orders" },
    ranking: settled(ranking),
    relay: settled(relay),
    ctr: settled(ctr),
    cashbook: settled(cashbook),
    hr: settled(hr),
    tasks: settled(tasks),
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
  if (key === "cod") return (content?.cod || []).map((order) => ({
    id: `cod:${order.id}`, kind: null, target: order, to: `${content.orderRoot}/${order.id}`,
    title: order.client || order.number || "Order",
    detail: [order.client && order.number, order.placedAt && `Placed ${ago(order.placedAt).replace(/^Just now$/, "just now")}`].filter(Boolean).join(" · "),
  }));
  if (key === "overdue") return (tasks?.overdueTasks || []).map((task) => ({
    id: `task:${task.id}`, kind: tasks.canUpdate ? "done" : null, target: task, to: `/m/tasks/t/${task.id}`,
    title: task.title, detail: [task.label, `Was due ${dayShort(task.dueDate)}`].filter(Boolean).join(" · "),
  }));
  if (key === "hr") return (hr?.waiting || []).map((response) => ({
    id: `hr:${response.id}`, kind: "review", target: response, to: `/m/hr/billing/${response.id}`,
    title: [response.reference, response.title].filter(Boolean).join(" · "), detail: `Sent ${ago(response.at).replace(/^Just now$/, "just now")}`,
  }));
  return [];
}

/** What is waiting on this person, most urgent first. Items at zero are left out. Cleared records count down at once. */
function waitingItems(figures, cleared = new Set()) {
  const items = [];
  const { content, relay, ctr, hr, tasks } = figures;
  // label: the count's words; task: one record's kind, for the queue table; short: the strip's words.
  const add = (key, total, one, many, rest, to, module, mark, [shortOne, shortMany] = []) => {
    const all = waitingRecords(key, figures);
    const records = all.filter((record) => !cleared.has(record.id));
    const n = Math.max(0, (total || 0) - (all.length - records.length));
    const phrase = `${n === 1 ? one : many} ${rest}`;
    const short = shortOne ? (n === 1 ? shortOne : shortMany) : capital(phrase);
    const more = (k) => <><span aria-hidden="true">+{k.toLocaleString("en-IN")} more</span><span className="sr-only">{`${k.toLocaleString("en-IN")} more ${k === 1 ? one : many} ${rest}`}</span></>;
    if (n) items.push({ key, count: n, label: capital(phrase), task: capital(`${one} ${rest}`), short, more, to, module, mark, records });
  };
  add("assigned", content?.assignedToMe, "order", "orders", "assigned to you", content && `${content.orderRoot}?assignee=me`, "Content", "content", ["Assigned to you", "Assigned to you"]);
  add("reports", tasks?.reportsDue, "report", "reports", "to send", "/m/tasks", "Tasks", "tasks", ["Report to send", "Reports to send"]);
  add("overdue", tasks?.overdue, "task", "tasks", "overdue", "/m/tasks", "Tasks", "tasks", ["Overdue task", "Overdue tasks"]);
  add("team", tasks?.teamMissed, "missed team report", "missed team reports", "to follow up", "/m/tasks/team", "Tasks", "tasks", ["Missed team report", "Missed team reports"]);
  add("orders", content?.toStart ?? content?.pendingOrders, "order", "orders", "to start", content?.ordersPath, "Content", "content", ["Order to start", "Orders to start"]);
  add("cod", content?.codToCollect, "COD payment", "COD payments", "to collect", "/admin/cod?filter=pending", "Content", "content", ["COD payment", "COD payments"]);
  add("relay", relay?.mine, "Support request", "Support requests", "assigned to you", "/m/relay", "SMM Support", "relay", ["Support request", "Support requests"]);
  add("hr", hr?.newResponses, "billing response", "billing responses", "to review", "/m/hr/billing", "HR", "hr", ["Billing to review", "Billing to review"]);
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
  // A billing response is read before it is marked reviewed, so Review opens it.
  review: { label: "Review", link: true },
};
/** The step for a record with no one-click action: COD opens to collect, anything else opens. */
const openLabel = (key) => (key === "cod" ? "View" : "Open");

/** The figures with records cleared here taken off, so every count on Home moves together. */
function withCleared(figures, cleared) {
  if (!cleared.size) return figures;
  const gone = (key) => waitingRecords(key, figures).filter((record) => cleared.has(record.id)).length;
  const less = (value, n) => Math.max(0, (value || 0) - n);
  const orders = gone("orders"), overdue = gone("overdue"), hr = gone("hr");
  return {
    ...figures,
    content: figures.content && { ...figures.content, pendingOrders: less(figures.content.pendingOrders, orders), toStart: figures.content.toStart == null ? undefined : less(figures.content.toStart, orders) },
    tasks: figures.tasks && { ...figures.tasks, overdue: less(figures.tasks.overdue, overdue), open: less(figures.tasks.open, overdue) },
    hr: figures.hr && { ...figures.hr, newResponses: less(figures.hr.newResponses, hr) },
  };
}

/** The live line under each module's name. */
function moduleFigure(key, figures) {
  const f = figures[key];
  if (!f) return null;
  switch (key) {
    case "content": return { value: f.pendingOrders, unit: f.pendingOrders === 1 ? "order waiting" : "orders waiting", calm: !f.pendingOrders };
    case "ranking": return { value: f.active, unit: f.active === 1 ? "keyword tracked" : "keywords tracked", note: f.tracked ? `${f.top10} in the top 10` : "Not checked yet", calm: true };
    case "relay": return { value: f.open, unit: f.open === 1 ? "open request" : "open requests", note: f.mine ? `${f.mine} assigned to you` : undefined, calm: !f.mine };
    case "ctr": return { value: f.done, unit: `of ${f.total} checks done today`, note: f.problems ? count(f.problems, "needs a look", "need a look") : undefined, calm: !f.pending && !f.problems };
    case "cashbook": return { value: rupees(f.left), unit: "in the cash box", note: `of ${rupees(f.collected)} collected`, calm: true };
    case "hr": return { value: f.newResponses, unit: f.newResponses === 1 ? "new billing response" : "new billing responses", calm: !f.newResponses };
    case "tasks": return { value: f.open, unit: f.open === 1 ? "open task" : "open tasks",
      note: f.reportsToday ? `${f.reportsSent} of ${f.reportsToday} reports sent today` : f.overdue ? `${f.overdue} overdue` : undefined, calm: !f.overdue && !f.reportsDue };
    default: return null;
  }
}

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



// Each kind of waiting work and each module gets a plain outline icon; module tints stay as marks.
const KIND_ICONS = { assigned: UserCheck, reports: ClipboardList, overdue: AlarmClock, team: Users, orders: Package, cod: Coins, relay: Share2, hr: FileText, ctr: ChartNoAxesColumn };
const MODULE_ICONS = { content: Package, ranking: TrendingUp, cashbook: Coins, relay: Share2, ctr: ChartNoAxesColumn, hr: UserRound, tasks: ListChecks };

// The page's head: its name, today's date and a Refresh that also keeps the figures fresh on its own.
function PageHead({ onRefresh, busy, ready }) {
  const { label, refresh } = useUpdated({ onRefresh, busy, auto: ready });
  return <header className="hh-head">
    {/* The top bar already says Home; the name stays for screen readers. */}
    <h1 className="sr-only">Overview</h1>
    <div className="hh-head__meta">
      <p className="hh-head__date">{today()}</p>
      <button type="button" className="hh-head__refresh" onClick={refresh} disabled={busy || !ready} aria-busy={busy || undefined} title={ready ? label : undefined}>
        <RefreshCw size={15} strokeWidth={1.75} aria-hidden="true" className={busy ? "hh-spin" : undefined} />Refresh
      </button>
      {ready && <span className="sr-only" aria-live="polite">{label}</span>}
    </div>
  </header>;
}

// The strip: how many of each kind of work wait, each opening its list, and how much is cleared today.
function Summary({ items, loading, total, cleared, incomplete }) {
  const high = total + cleared;
  return <section className="hh-summary hh-panel" aria-label="What needs you today">
    {loading ? <ul className="hh-summary__list" aria-hidden="true">
      {[0, 1, 2].map((index) => <li key={index} className="hh-summary__item"><span className="hub-skeleton hh-summary__skeleton" /></li>)}
    </ul> : items.length ? <ul className="hh-summary__list">
      {items.map((item) => {
        const Icon = KIND_ICONS[item.key] || Package;
        return <li key={item.key}>
          <Link to={item.to} className="hh-summary__item">
            <Icon size={24} strokeWidth={1.5} aria-hidden="true" className="hh-summary__icon" />
            <Ticker value={item.count} className="hh-summary__count" />
            <span className="hh-summary__label">{item.short}</span>
          </Link>
        </li>;
      })}
    </ul> : <p className="hh-summary__none">
      <Check size={18} strokeWidth={2} aria-hidden="true" />
      {incomplete ? "Some modules didn't load, so this may not be everything." : "Nothing needs you right now."}
    </p>}
    {!loading && high > 0 && <p className="hh-summary__cleared" aria-live="polite"><span><Ticker value={cleared} /> of {high.toLocaleString("en-IN")} cleared</span></p>}
  </section>;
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
  // The first one-click step on the page is the primary action; everything else is secondary.
  const tone = action && !action.link && first ? "primary" : "secondary";
  const className = `dashboard-action dashboard-action--${tone} hh-qrow__act`;
  if (action && !action.link) return <button type="button" className={className} onClick={() => onAct(record)} aria-label={label}>{name}</button>;
  return <Link to={row.to} className={className} aria-label={label}>{name}</Link>;
}

// The queue: a table of waiting work, the record, the module it belongs to and the one step that clears it.
function Queue({ items, loading, total, cleared, onAct, onRefresh, refreshing, failed = [] }) {
  const reduce = useReducedMotion();
  const touch = useMediaQuery("(pointer: coarse)");
  // The tick only animates when the list empties while you watch, not when Home opens already clear.
  const [hadItems, setHadItems] = useState(false);
  if (items.length && !hadItems) setHadItems(true);
  const celebrate = hadItems && !items.length && !reduce;
  const rows = queueRows(items);
  const firstAct = rows.find((row) => row.record?.kind && !ACTIONS[row.record.kind].link)?.id;
  const loadFailed = failed.filter((entry) => !entry.setup);
  const high = total + cleared;
  return <section className="hh-queue hh-panel" aria-labelledby="hh-queue-title">
    <div className="hh-sec__head">
      <h2 id="hh-queue-title" className="hh-sec__title hub-title">Your queue</h2>
      {!loading && high > 0 && <p className="hh-sec__note">{count(total, "item")} · {cleared.toLocaleString("en-IN")} of {high.toLocaleString("en-IN")} cleared</p>}
    </div>
    {loading ? <div className="hh-skeleton" role="img" aria-label="Loading">{[0, 1, 2, 3].map((index) => <span key={index} className="hub-skeleton" />)}</div>
      : rows.length ? <>
        <div className="hh-qhead" aria-hidden="true"><span>Task</span><span>Details</span><span>Module</span><span>Action</span></div>
        <ul className="hh-qlist">
          <AnimatePresence initial={false}>
            {rows.map((row) => {
              const swipe = touch && row.record?.kind && !ACTIONS[row.record.kind].link;
              const cells = <>
                <span className="hh-qrow__task"><ModuleMark module={row.item.mark} />
                  <span className="hh-qrow__task-text"><span>{row.item.task}</span>
                    {row.more > 0 && <Link to={row.item.to} className="hh-link hh-qrow__more">{row.item.more(row.more)}</Link>}
                  </span>
                </span>
                <Link to={row.to} className="hh-qrow__details" draggable={false}>
                  <span className="hh-qrow__title">{row.record ? row.title : `${row.item.count.toLocaleString("en-IN")} waiting`}</span>
                  {row.detail && <span className="hh-qrow__detail">{row.detail}</span>}
                </Link>
                <span className="hh-qrow__module"><span className="hh-qrow__module-label">Module </span>{row.item.module}</span>
                <QueueAction row={row} onAct={onAct} first={row.id === firstAct} />
              </>;
              return <motion.li key={row.id} layout={!reduce} className="hh-qrow-wrap"
                exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0, transition: { duration: BASE, ease: EASE } }}>
                {swipe ? <SwipeRow record={row.record} onAct={onAct}><div className="hh-qrow">{cells}</div></SwipeRow> : <div className="hh-qrow">{cells}</div>}
              </motion.li>;
            })}
          </AnimatePresence>
        </ul>
      </>
        : loadFailed.length ? null : <div className="hh-queue__clear">
          <motion.span className="hh-queue__tick" initial={celebrate ? { scale: 0.4, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}>
            <Check size={16} strokeWidth={2.2} aria-hidden="true" />
          </motion.span>
          <p>{cleared ? `All clear. ${count(cleared, "thing")} cleared today. ` : "All clear. "}New orders, requests and responses show up here.</p>
        </div>}
    {!loading && loadFailed.length > 0 && <ul className="hh-queue__failed" role="status">
      {loadFailed.map((entry) => <li key={entry.key}>
        <ModuleMark module={entry.key} />
        <p>Couldn't load {MODULE_NAMES[entry.key]}, so its work isn't counted here.</p>
        <button type="button" className="hh-link" onClick={onRefresh} disabled={refreshing}>Try again</button>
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

const changeText = (now, before) => {
  if (!Number.isFinite(now) || !Number.isFinite(before) || before === 0) return null;
  const change = Math.round(((now - before) / Math.abs(before)) * 100);
  return change === 0 ? "No change" : `${change > 0 ? "+" : "\u2212"}${Math.abs(change)}%`;
};

// Orders and collections: the period's order value against the period before, the running total as a chart, and
// how much of it is collected and still to come in.
function MoneyIn({ overviewPath }) {
  const [days, setDays] = useState(30);
  const load = useCallback(() => hubService.getContentInsights(days), [days]);
  const { data, loading, error, reload } = useAsyncResource(load, { errorMessage: "Couldn't load the order figures." });
  const series = data?.series || [];
  const totals = data?.totals || { orders: 0, value: 0, collected: 0 };
  const previous = data?.previous || {};
  const ranked = [...series].sort((a, b) => b.value - a.value);
  const best = ranked[0]?.value > 0 && ranked[0].value > (ranked[1]?.value || 0) ? ranked[0] : null;
  const summary = data ? `${count(totals.orders, "order")} worth ${rupees(totals.value)} in the last ${days} days${previous.value ? `, against ${rupees(previous.value)} in the ${days} days before` : ""}.${best ? ` Best day: ${dayFull(best.date)}, ${rupees(best.value)}.` : ""}` : "";
  const trend = series.length > 1 && (totals.value > 0 || previous.value > 0);
  const change = changeText(totals.value, previous.value);

  return <section className="hh-money hh-panel" aria-labelledby="hh-money-title">
    <div className="hh-sec__head">
      <h2 id="hh-money-title" className="hh-sec__title hub-title">Orders and collections</h2>
      <Segmented label="Period" value={days} onChange={setDays} options={PERIODS} />
    </div>
    {error && !data ? <p role="alert" className="hh-error">{error} <button type="button" onClick={() => reload()}>Try again</button></p>
      : loading && !data ? <div className="hh-money__skeleton" role="img" aria-label="Loading">{[0, 1, 2, 3].map((index) => <span key={index} className="hub-skeleton" />)}</div>
        : <>
          <div className="hh-money__figure">
            <p className="hh-money__label">Order value</p>
            <p className="hh-money__value hub-figure-l">{formatCompactRupees(totals.value)}</p>
            <p className="hh-money__change">
              {change ? <><strong>{change}</strong> vs previous period ({count(totals.orders, "order")})</> : `${count(totals.orders, "order")} in the last ${days} days`}
            </p>
          </div>
          {trend ? <MoneyChart series={series} now={runningTotal(series)} before={data.previousSeries ? runningTotal(data.previousSeries) : undefined} label={summary} />
            : <p className="hh-money__empty">No orders in the last {days} days yet.</p>}
          <dl className="hh-money__split">
            <div><dt>Collected</dt><dd className="hub-figure-s">{formatCompactRupees(totals.collected)}</dd></div>
            <div><dt>Outstanding</dt><dd className="hub-figure-s">{formatCompactRupees(Math.max(0, totals.value - totals.collected))}</dd></div>
          </dl>
          <Link to={overviewPath} className="hh-money__foot"><span>Open full overview</span><ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" /></Link>
        </>}
  </section>;
}

/** A module card's one line: its live figure, or why there is none. */
function moduleLine(module, figures, failed) {
  const problem = failed.find((entry) => entry.key === module.key);
  if (problem) return problem.setup ? "Not configured" : "Couldn't load";
  const figure = moduleFigure(module.key, figures);
  if (!figure) return null;
  const f = figures[module.key];
  if (module.key === "ctr") return figure.note ? "Needs attention" : `${f.done} of ${f.total} done today`;
  if (module.key === "hr") return count(f.newResponses, "billing response");
  return `${typeof figure.value === "number" ? figure.value.toLocaleString("en-IN") : figure.value} ${figure.unit}`;
}

// Modules: a row each with its icon, name and live line; the ones not set up on this server are
// listed under the heading.
function ModuleDirectory({ modules, figures, loading, failed = [] }) {
  const [open, setOpen] = useState(false);
  const setup = failed.filter((entry) => entry.setup);
  return <section className="hh-modules hh-panel" aria-labelledby="hh-modules-title">
    <div className="hh-sec__head">
      <h2 id="hh-modules-title" className="hh-sec__title hub-title">Modules</h2>
      {setup.length > 0 && <button type="button" className="hh-setup" aria-expanded={open} aria-controls="hh-setup-list" onClick={() => setOpen((value) => !value)}>
        <CircleAlert size={17} strokeWidth={1.75} aria-hidden="true" />
        <span className="hh-setup__text">{count(setup.length, "module needs", "modules need")} setup</span>
        <ChevronDown size={16} strokeWidth={1.75} aria-hidden="true" className="hh-setup__chevron" />
      </button>}
    </div>
    {setup.length > 0 && open && <ul id="hh-setup-list" className="hh-setup__list">
      {setup.map((entry) => <li key={entry.key}>{MODULE_NAMES[entry.key]} isn't set up on this server yet. Its database setting is missing; see Docs/go-live.md.</li>)}
    </ul>}
    <ul className="hh-modules__grid">
      {modules.map((module) => {
        const Icon = MODULE_ICONS[module.key] || Package;
        const line = moduleLine(module, figures, failed);
        return <li key={module.key}>
          <Link to={module.path} className="hh-module">
            <Icon size={20} strokeWidth={1.5} aria-hidden="true" className="hh-module__icon" />
            <span className="hh-module__name">{module.name}</span>
            <span className="hh-module__line" title={line || undefined}>
              {line || (loading ? <span className="hub-skeleton hh-module__skeleton" role="img" aria-label="Loading" /> : levelLabel(module.level))}
            </span>
            <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" className="hh-go" />
          </Link>
        </li>;
      })}
    </ul>
  </section>;
}

function RecentActivity() {
  const load = useCallback(() => hubService.getActivity({ page: 1 }), []);
  const { data, loading } = useAsyncResource(load, { errorMessage: "Couldn't load recent activity." });
  const entries = (data?.entries || []).slice(0, 6);
  if (!loading && !entries.length) return null;
  return <section className="hh-activity hh-panel" aria-labelledby="hh-activity-title">
    <div className="hh-sec__head">
      <h2 id="hh-activity-title" className="hh-sec__title hub-title">Recent activity</h2>
      <Link to="/admin/activity" className="hh-seeall">See all<ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" /></Link>
    </div>
    {loading && !data ? <div className="hh-skeleton" role="img" aria-label="Loading">{[0, 1, 2, 3].map((index) => <span key={index} className="hub-skeleton" />)}</div>
      : <ol className="hh-activity__list">
        {entries.map((entry) => <li key={entry._id}>
          <span className="hh-activity__avatar" aria-hidden="true">{String(entry.actorName || "S").charAt(0).toUpperCase()}</span>
          <p><strong>{entry.actorName || "System"}</strong> {entry.label.charAt(0).toLowerCase() + entry.label.slice(1)}{entry.targetName ? <>: <span className="hh-activity__target">{entry.targetName}</span></> : null}</p>
          <time dateTime={entry.createdAt}>{ago(entry.createdAt)}</time>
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
  const total = items.reduce((sum, item) => sum + item.count, 0);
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
  const failed = live.data?.failed || [];

  return <div className="hh">
    <PageHead onRefresh={() => live.reload(true)} busy={live.refreshing} ready={Boolean(live.data)} />
    <Summary items={items} loading={waitingLoading} total={total} cleared={clearedToday} incomplete={failed.some((entry) => !entry.setup)} />

    {error && <p role="alert" className="hh-error">{error} <button type="button" onClick={() => reload()}>Try again</button></p>}
    {!loading && !error && modules.length === 0 && <EmptyState title="No modules yet" description="Ask an admin to give you access to the modules you work in." />}

    {modules.length > 0 && <>
      <div className={`hh-grid${showsMoney ? "" : " hh-grid--one"}`}>
        <div className="hh-col">
          {showsOrders && user?.role === "employee" && <AssignedPaymentPins />}
          <Queue items={items} loading={waitingLoading} total={total} cleared={clearedToday} onAct={act}
            onRefresh={() => live.reload(true)} refreshing={live.refreshing} failed={failed} />
        </div>
        {showsMoney && <MoneyIn overviewPath={user?.role === "admin" ? "/admin" : "/staff"} />}
      </div>
      <div className={`hh-grid${showsActivity ? "" : " hh-grid--one"}`}>
        <ModuleDirectory modules={modules} figures={withCleared(figures, cleared)} loading={waitingLoading} failed={failed} />
        {showsActivity && <RecentActivity />}
      </div>
    </>}
  </div>;
}
