import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Check } from "lucide-react";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import useMediaQuery from "../../hooks/useMediaQuery";
import hubService from "../../services/hubService";
import adminOrderService from "../../services/adminOrderService";
import hrService from "../../modules/hr/hrService";
import tasksService from "../../modules/tasks/tasksService";
import { notifyOrderStatusChange } from "../../hooks/useOrderStatusRefresh";
import { withUndo } from "../../utils/undo";
import { canSeeOrderMoney, isHubOwner, levelLabel } from "../../utils/hubAccess";
import AssignedPaymentPins from "../../components/AssignedPaymentPins";
import { BandFiguresPlaceholder, EmptyState, HeroFigure, InkBand, ModuleMark, RefreshButton, SegmentBar, Segmented } from "../../components/dash";
import { formatCompactRupees } from "../../utils/money";
import { recordTotal, subscribe as subscribeTally, tallyFor } from "./dayTally";
import "./hub-home.css";
import { BASE, EASE, MOVE } from "../../utils/motion";

// Glow Hub home, the control room: an ink band that says how much needs this person and
// fills as they clear it, then the queue itself, money in (for those who see it) and each
// module with its live figure. Every number comes from a module the person can open; a
// module that fails to answer just drops out.

const TIME_ZONE = "Asia/Kolkata";
const PERIODS = [{ value: 7, label: "7 days" }, { value: 30, label: "30 days" }, { value: 90, label: "90 days" }];

const greeting = () => {
  const hour = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: TIME_ZONE }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};
const today = () => new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: TIME_ZONE }).format(new Date());
const rupees = (n) => `${n < 0 ? "−" : ""}₹${Math.round(Math.abs(n || 0)).toLocaleString("en-IN")}`;
const count = (n, one, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;
const dayFull = (date) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const dayShort = (date) => new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
const MODULE_NAMES = { content: "Content", ranking: "Ranking", relay: "Relay Desk", ctr: "CTR Monitor", cashbook: "Cash Book", hr: "HR", tasks: "Team Tasks" };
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
  if (key === "assigned") return (content?.assigned || []).map((order) => ({
    id: `assigned:${order.id}`, kind: null, target: order, to: `${content.orderRoot}/${order.id}`,
    title: [order.number, order.client].filter(Boolean).join(" · "),
    detail: [order.service, dueText(order.dueDate)].filter(Boolean).join(" · "),
  }));
  if (key === "reports") return (tasks?.dueReports || []).map((slot) => ({
    id: `report:${slot.key}`, kind: "write", target: slot, to: `/m/tasks?write=${encodeURIComponent(slot.key)}`,
    title: slot.label, detail: slot.state === "missed" ? `Was due at ${clock(slot.due)}` : `Due at ${clock(slot.due)}`,
  }));
  if (key === "orders") return (content?.pending || []).map((order) => ({
    id: `order:${order.id}`, kind: content.canStart ? "start" : null, target: order, to: `${content.orderRoot}/${order.id}`,
    title: [order.number, order.client].filter(Boolean).join(" · "),
    detail: [order.service + (order.services > 1 ? ` +${order.services - 1}` : ""), ago(order.placedAt)].filter(Boolean).join(" · "),
  }));
  if (key === "overdue") return (tasks?.overdueTasks || []).map((task) => ({
    id: `task:${task.id}`, kind: tasks.canUpdate ? "done" : null, target: task, to: `/m/tasks/t/${task.id}`,
    title: `${task.label} · ${task.title}`, detail: `Was due ${dayShort(task.dueDate)}`,
  }));
  if (key === "hr") return (hr?.waiting || []).map((response) => ({
    id: `hr:${response.id}`, kind: hr.canReview ? "review" : null, target: response, to: `/m/hr/billing/${response.id}`,
    title: [response.reference, response.title].filter(Boolean).join(" · "), detail: `Sent ${ago(response.at).replace(/^Just now$/, "just now")}`,
  }));
  return [];
}

/** What is waiting on this person, most urgent first. Items at zero are left out. Cleared records count down at once. */
function waitingItems(figures, cleared = new Set()) {
  const items = [];
  const { content, relay, ctr, hr, tasks } = figures;
  // label: what the list shows next to the count; text: the same, as part of the briefing sentence.
  const add = (key, total, one, many, rest, to, module, mark) => {
    const all = waitingRecords(key, figures);
    const records = all.filter((record) => !cleared.has(record.id));
    const n = Math.max(0, (total || 0) - (all.length - records.length));
    const phrase = `${n === 1 ? one : many} ${rest}`;
    if (n) items.push({ key, count: n, label: capital(phrase), phrase, to, module, mark, records });
  };
  add("assigned", content?.assignedToMe, "order", "orders", "assigned to you", content && `${content.orderRoot}?assignee=me`, "Content", "content");
  add("reports", tasks?.reportsDue, "report", "reports", "to send", "/m/tasks", "Team Tasks", "tasks");
  add("overdue", tasks?.overdue, "task", "tasks", "overdue", "/m/tasks", "Team Tasks", "tasks");
  add("team", tasks?.teamMissed, "missed team report", "missed team reports", "to follow up", "/m/tasks/team", "Team Tasks", "tasks");
  add("orders", content?.toStart ?? content?.pendingOrders, "order", "orders", "to start", content?.ordersPath, "Content", "content");
  add("cod", content?.codToCollect, "COD payment", "COD payments", "to collect", "/admin/cod?filter=pending", "Content", "content");
  add("relay", relay?.mine, "Relay request", "Relay requests", "assigned to you", "/m/relay", "Relay Desk", "relay");
  add("hr", hr?.newResponses, "billing response", "billing responses", "to review", "/m/hr/billing", "HR", "hr");
  add("ctr", ctr?.pending, "CTR check", "CTR checks", "to verify", "/m/ctr", "CTR Monitor", "ctr");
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
  review: { label: "Mark reviewed", done: (response) => `${response.reference} marked reviewed.`,
    send: (response) => hrService.updateBillingResponse(response.id, response.version, { status: "reviewed" }) },
};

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


const MAX_SEGMENTS = 40;

/** The day's work as segments: cleared ones filled, waiting ones empty. Long days are scaled to fit. */
function daySegments(high, total) {
  if (!high) return [];
  const scale = high > MAX_SEGMENTS ? MAX_SEGMENTS / high : 1;
  const all = Math.max(1, Math.round(high * scale));
  const done = Math.min(all, Math.round((high - total) * scale));
  return Array.from({ length: all }, (_, index) => ({ key: index, done: index < done }));
}

// The ink band: the date, the greeting with how much needs the person, each kind of work as a
// big number, and a bar that fills as the day's work is cleared.
function Band({ name, items, loading, total, tally, incomplete = false }) {
  const high = tally ? Math.max(tally.high, total) : total;
  const cleared = Math.max(0, high - total);
  const things = total === 1 ? "thing needs" : "things need";
  return <InkBand as="header" className="hub-band">
    <div className="hub-band__inner">
      <p className="hub-band__date">{today()}</p>
      <h1 className="hub-band__title hub-display-1">
        {greeting()}{name ? `, ${name}` : ""}.{" "}
        <span className="hub-band__rest" aria-live="polite">
          {loading ? "Checking your modules…"
            : total ? <><Ticker value={total} /> {things} you.</>
              : incomplete ? "Some modules didn't load."
                : cleared ? `All clear, ${count(cleared, "thing")} done today.`
                  : "Nothing needs you right now."}
        </span>
      </h1>
      {loading && <BandFiguresPlaceholder count={3} day />}
      {!loading && items.length > 0 && <ul className="hub-band-figures">
        {items.map((item) => <li key={item.key}>
          <Link to={item.to} className="hub-band-figure">
            <span className="hub-band-figure__module"><ModuleMark module={item.mark} />{item.module}</span>
            <Ticker value={item.count} className="hub-band-figure__count hub-figure-l" />
            <span className="hub-band-figure__label">{item.label}</span>
          </Link>
        </li>)}
      </ul>}
      {!loading && high > 0 && <div className="hub-band__day">
        <SegmentBar segments={daySegments(high, total)} label={`${cleared} of ${high} cleared today`} />
        <p aria-hidden="true"><Ticker value={cleared} /> of {high.toLocaleString("en-IN")} cleared today</p>
      </div>}
    </div>
  </InkBand>;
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

function WaitingRecords({ records, onAct }) {
  const reduce = useReducedMotion();
  const touch = useMediaQuery("(pointer: coarse)");
  if (!records.length) return null;
  return <ul className="hh-records">
    <AnimatePresence initial={false}>
      {records.map((record) => {
        const row = <>
          <Link to={record.to} className="hh-record__link" draggable={false}>
            <span className="hh-record__title">{record.title}</span>
            <span className="hh-record__detail">{record.detail}</span>
          </Link>
          {record.kind && (ACTIONS[record.kind].link
            ? <Link to={record.to} className="dashboard-action dashboard-action--secondary dashboard-action--compact hh-record__act"
              aria-label={`${ACTIONS[record.kind].label}: ${record.title}`}>{ACTIONS[record.kind].label}</Link>
            : <button type="button" className="dashboard-action dashboard-action--secondary dashboard-action--compact hh-record__act"
              onClick={() => onAct(record)} aria-label={`${ACTIONS[record.kind].label}: ${record.title}`}>{ACTIONS[record.kind].label}</button>)}
        </>;
        return <motion.li key={record.id} className="hh-record"
          exit={reduce ? { opacity: 0 } : { opacity: 0, height: 0, transition: { duration: BASE, ease: EASE } }}>
          {touch && record.kind && !ACTIONS[record.kind].link ? <SwipeRow record={record} onAct={onAct}>{row}</SwipeRow> : row}
        </motion.li>;
      })}
    </AnimatePresence>
  </ul>;
}

// The queue: each kind of waiting work, its first few records with the one step that clears them.
function Queue({ items, loading, updatedAt, onRefresh, refreshing, onAct, cleared, failed = [] }) {
  const reduce = useReducedMotion();
  // The tick only animates when the list empties while you watch, not when Home opens already clear.
  const [hadItems, setHadItems] = useState(false);
  if (items.length && !hadItems) setHadItems(true);
  const celebrate = hadItems && !items.length && !reduce;
  return <section className="hh-queue" aria-labelledby="hh-queue-title">
    <div className="hh-sec__head">
      <h2 id="hh-queue-title" className="hh-sec__title hub-title">Your queue</h2>
      {updatedAt && <RefreshButton onClick={onRefresh} busy={refreshing} />}
    </div>
    {loading ? <div className="hh-skeleton" role="img" aria-label="Loading">{[0, 1, 2, 3, 4].map((index) => <span key={index} className="hub-skeleton" />)}</div>
      : items.length ? <ul className="hh-queue__list">
        {items.map((item) => <li key={item.key}>
          <Link to={item.to} className="hh-waiting__item">
            <ModuleMark module={item.mark} />
            <span className="hh-waiting__text"><span>{item.label}</span><span className="hh-waiting__module">{item.module}</span></span>
            <Ticker value={item.count} className="hh-waiting__count" />
            <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" className="hh-go" />
          </Link>
          <WaitingRecords records={item.records} onAct={onAct} />
        </li>)}
      </ul>
        : failed.length ? null : <div className="hh-queue__clear">
          <motion.span className="hh-queue__tick" initial={celebrate ? { scale: 0.4, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}>
            <Check size={16} strokeWidth={2.2} aria-hidden="true" />
          </motion.span>
          <p>{cleared ? `All clear. ${count(cleared, "thing")} cleared today. ` : "All clear. "}New orders, requests and responses show up here.</p>
        </div>}
    {!loading && failed.length > 0 && <ul className="hh-queue__failed" role="status">
      {failed.map((entry) => <li key={entry.key}>
        <ModuleMark module={entry.key} />
        <p>{entry.setup ? `${MODULE_NAMES[entry.key]} isn't set up on this server yet, so its work can't show here.`
          : `Couldn't load ${MODULE_NAMES[entry.key]}, so its work isn't counted here.`}</p>
        {!entry.setup && <button type="button" className="hh-link" onClick={onRefresh} disabled={refreshing}>Try again</button>}
      </li>)}
    </ul>}
  </section>;
}

/** A running total, so this period and the one before can share one honest line. */
const runningTotal = (rows = []) => { let sum = 0; return rows.map((row) => (sum += row.value || 0)); };

// Money in: the period's order value as one big figure against the period before, then how much
// of it has been collected.
function MoneyIn({ overviewPath }) {
  const [days, setDays] = useState(30);
  const load = useCallback(() => hubService.getContentInsights(days), [days]);
  const { data, loading, error, reload } = useAsyncResource(load, { errorMessage: "Couldn't load the order figures." });
  const series = data?.series || [];
  const totals = data?.totals || { orders: 0, value: 0, collected: 0 };
  const previous = data?.previous || {};
  // The best day is named only when one day clearly stands out.
  const ranked = [...series].sort((a, b) => b.value - a.value);
  const best = ranked[0]?.value > 0 && ranked[0].value > (ranked[1]?.value || 0) ? ranked[0] : null;
  const summary = data ? `${count(totals.orders, "order")} worth ${rupees(totals.value)} in the last ${days} days${previous.value ? `, against ${rupees(previous.value)} in the ${days} days before` : ""}.${best ? ` Best day: ${dayFull(best.date)}, ${rupees(best.value)}.` : ""}` : "";
  const trend = series.length > 1 && (totals.value > 0 || previous.value > 0);
  const share = totals.value > 0 ? Math.min(1, totals.collected / totals.value) : 0;

  return <section className="hh-money" aria-labelledby="hh-money-title">
    <div className="hh-sec__head">
      <h2 id="hh-money-title" className="hh-sec__title hub-title">Money in</h2>
      <Segmented label="Period" value={days} onChange={setDays} options={PERIODS} />
    </div>
    {error && !data ? <p role="alert" className="hh-error">{error} <button type="button" onClick={() => reload()}>Try again</button></p>
      : loading && !data ? <div className="hh-money__skeleton" role="img" aria-label="Loading">{[0, 1, 2, 3].map((index) => <span key={index} className="hub-skeleton" />)}</div>
        : <>
          <HeroFigure label="Order value" value={formatCompactRupees(totals.value)} now={totals.value} before={previous.value}
            beforeLabel={`the ${days} days before`} hint={count(totals.orders, "order")}
            series={trend ? runningTotal(series) : undefined} previousSeries={trend && data.previousSeries ? runningTotal(data.previousSeries) : undefined}
            chartLabel={summary} />
          {totals.value > 0 && <div className="hh-collect">
            <div className="hh-collect__bar" aria-hidden="true"><span style={{ transform: `scaleX(${share})` }} /></div>
            <dl className="hh-collect__figures">
              <div><dt>Collected, {Math.round(share * 100)}%</dt><dd className="hub-figure-s">{formatCompactRupees(totals.collected)}</dd></div>
              <div><dt>Still to come in</dt><dd className="hub-figure-s">{formatCompactRupees(Math.max(0, totals.value - totals.collected))}</dd></div>
            </dl>
          </div>}
          <p className="hh-money__foot">{summary && <span>{summary}</span>}<Link to={overviewPath} className="hh-link">Open the full overview</Link></p>
        </>}
  </section>;
}

function ModuleDirectory({ modules, figures, loading }) {
  return <section className="hh-modules" aria-labelledby="hh-modules-title">
    <h2 id="hh-modules-title" className="hh-sec__title hub-title">Your modules</h2>
    <ul className="hh-modules__list">
      {modules.map((module) => {
        const figure = moduleFigure(module.key, figures);
        return <li key={module.key}>
          <Link to={module.path} className="hh-module">
            <ModuleMark module={module.key} />
            <span className="hh-module__name">{module.name}</span>
            <span className="hh-module__figure" data-calm={figure?.calm || undefined}>
              {figure ? <>
                <span className="hh-module__line">
                  {typeof figure.value === "number" ? <Ticker value={figure.value} className="hh-module__value" /> : <span className="hh-module__value">{figure.value}</span>}
                  {" "}{figure.unit}
                </span>
                {figure.note && <span className="hh-module__note">{figure.note}</span>}
              </> : loading ? <span className="hub-skeleton hh-module__skeleton" role="img" aria-label="Loading" /> : <span className="hh-module__note">{levelLabel(module.level)}</span>}
            </span>
            <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" className="hh-go" />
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
  return <section className="hh-activity" aria-labelledby="hh-activity-title">
    <div className="hh-sec__head">
      <h2 id="hh-activity-title" className="hh-sec__title hub-title">Recent activity</h2>
      <Link to="/admin/activity" className="hh-link">See all</Link>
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
  const firstName = String(user?.name || "").trim().split(/\s+/)[0];
  const moduleKeys = modules.map((module) => `${module.key}:${module.level}`).sort().join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reload only when the person's modules change
  const loadLive = useCallback(async () => ({ ...(await loadFigures(modules, user)), at: new Date() }), [moduleKeys, user?.role]);
  const live = useAsyncResource(loadLive, { initialData: null, errorMessage: "Unable to load the figures." });
  const figures = live.data || {};
  // Records cleared from the list here: hidden at once, sent when their Undo toast closes.
  const [cleared, setCleared] = useState(() => new Set());
  const items = waitingItems(figures, cleared);
  const total = items.reduce((sum, item) => sum + item.count, 0);
  // The day's tally follows the server's totals; hidden-for-Undo records only move the display.
  const userId = String(user?.id || user?._id || "");
  const serverTotal = live.data && !live.data.partial ? waitingItems(figures).reduce((sum, item) => sum + item.count, 0) : null;
  useEffect(() => { if (serverTotal !== null) recordTotal(userId, serverTotal); }, [userId, serverTotal]);
  const tally = useSyncExternalStore(subscribeTally, () => tallyFor(userId), () => null);
  const clearedToday = tally ? Math.max(0, Math.max(tally.high, total) - total) : 0;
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
    requestAnimationFrame(() => document.querySelector(".hh-record__act, .hh-waiting__item")?.focus({ preventScroll: true }));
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

  return <div className="hh">
    <Band name={firstName} items={items} loading={waitingLoading} total={total} tally={tally} incomplete={Boolean(live.data?.failed?.some((entry) => !entry.setup))} />

    {error && <p role="alert" className="hh-error">{error} <button type="button" onClick={() => reload()}>Try again</button></p>}
    {!loading && !error && modules.length === 0 && <EmptyState title="No modules yet" description="Ask an admin to give you access to the modules you work in." />}

    {modules.length > 0 && <div className="hh-row">
      <div className="hh-col hh-col--work">
        {showsOrders && user?.role === "employee" && <AssignedPaymentPins />}
        <Queue items={items} loading={waitingLoading} updatedAt={live.data?.at} onRefresh={() => live.reload(true)} refreshing={live.refreshing} onAct={act} cleared={clearedToday} failed={live.data?.failed} />
        {isHubOwner(user) && <RecentActivity />}
      </div>
      <div className="hh-col">
        {showsMoney && <MoneyIn overviewPath={user?.role === "admin" ? "/admin" : "/staff"} />}
        <ModuleDirectory modules={modules} figures={withCleared(figures, cleared)} loading={waitingLoading} />
      </div>
    </div>}
  </div>;
}
