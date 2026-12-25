import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { ArrowUpRight, BriefcaseBusiness, Check, Inbox, Layers3, ListChecks, MousePointerClick, RefreshCw, TrendingUp, Wallet } from "lucide-react";
import { useAuth } from "../../context/authSessionContext";
import useAsyncResource from "../../hooks/useAsyncResource";
import hubService from "../../services/hubService";
import { isHubOwner, levelLabel } from "../../utils/hubAccess";
import { EmptyState, Segmented } from "../../components/dash";
import "./hub-home.css";

// Glow Hub home: a short briefing for the day. What is waiting for this person,
// how orders are going, and each module with its live figure. Every number comes
// from a module the person can open; a module that fails to answer just drops out.

const TIME_ZONE = "Asia/Kolkata";
const ICONS = { content: Layers3, ranking: TrendingUp, relay: Inbox, ctr: MousePointerClick, cashbook: Wallet, hr: BriefcaseBusiness, tasks: ListChecks };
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
    content: settled(content) && { ...settled(content), ordersPath: isAdmin ? "/admin/orders?status=pending" : "/staff/orders?status=pending" },
    ranking: settled(ranking),
    relay: settled(relay),
    ctr: settled(ctr),
    cashbook: settled(cashbook),
    hr: settled(hr),
    tasks: settled(tasks),
  };
}

/** What is waiting on this person, most urgent first. Items at zero are left out. */
function waitingItems(figures) {
  const items = [];
  const { content, relay, ctr, hr, tasks } = figures;
  // label: what the list shows next to the count; text: the same, as part of the briefing sentence.
  const add = (key, n, one, many, rest, to, module) => {
    if (n) items.push({ key, count: n, label: capital(`${n === 1 ? one : many} ${rest}`), text: `${count(n, one, many)} ${rest}`, to, module });
  };
  add("reports", tasks?.reportsDue, "report", "reports", "to send", "/m/tasks", "Team Tasks");
  add("overdue", tasks?.overdue, "task", "tasks", "overdue", "/m/tasks", "Team Tasks");
  add("team", tasks?.teamMissed, "missed team report", "missed team reports", "to follow up", "/m/tasks/team", "Team Tasks");
  add("orders", content?.pendingOrders, "order", "orders", "to start", content?.ordersPath, "Content");
  add("cod", content?.codToCollect, "COD payment", "COD payments", "to collect", "/admin/cod?filter=pending", "Content");
  add("relay", relay?.mine, "Relay request", "Relay requests", "assigned to you", "/m/relay", "Relay Desk");
  add("hr", hr?.newResponses, "billing response", "billing responses", "to review", "/m/hr/billing", "HR");
  add("ctr", ctr?.pending, "CTR check", "CTR checks", "to verify", "/m/ctr", "CTR Monitor");
  return items;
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

function Briefing({ name, items, loading }) {
  const total = items.reduce((sum, item) => sum + item.count, 0);
  return <header className="hh-brief">
    <p className="hh-brief__date">{today()}</p>
    <h1 className="hh-brief__title">{greeting()}{name ? `, ${name}` : ""}.</h1>
    <p className="hh-brief__line" aria-live="polite">
      {loading ? <span className="hh-brief__wait">Checking your modules…</span>
        : items.length === 1 ? <>You have <Link to={items[0].to} className="hh-brief__link">{items[0].text}</Link>.</>
        : items.length ? <>{total === 1 ? "One thing is" : `${total} things are`} waiting for you: {items.map((item, index) => <span key={item.key}>
          {index > 0 && (index === items.length - 1 ? " and " : ", ")}<Link to={item.to} className="hh-brief__link">{item.text}</Link>
        </span>)}.</>
          : "Nothing is waiting for you right now."}
    </p>
  </header>;
}

function WaitingList({ items, loading, updatedAt, onRefresh, refreshing }) {
  return <section className="hh-panel hh-waiting" aria-labelledby="hh-waiting-title">
    <h2 id="hh-waiting-title" className="hh-panel__title">Waiting on you</h2>
    {loading ? <div className="hh-waiting__skeleton" role="img" aria-label="Loading">{[0, 1, 2].map((index) => <span key={index} className="hub-skeleton" />)}</div>
      : items.length ? <ul className="hh-waiting__list">
        {items.map((item) => <li key={item.key}>
          <Link to={item.to} className="hh-waiting__item">
            <span className="hh-waiting__count">{item.count}</span>
            <span className="hh-waiting__text"><span>{item.label}</span><span className="hh-waiting__module">{item.module}</span></span>
            <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" className="hh-waiting__go" />
          </Link>
        </li>)}
      </ul>
        : <div className="hh-waiting__clear"><span className="hh-waiting__tick"><Check size={16} strokeWidth={2.2} aria-hidden="true" /></span><p>All clear. New orders, requests and responses show up here.</p></div>}
    {updatedAt && <div className="hh-waiting__foot">
      <span>Updated at {new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: TIME_ZONE }).format(updatedAt)}</span>
      <button type="button" className="hh-refresh" onClick={onRefresh} disabled={refreshing}>
        <RefreshCw size={14} strokeWidth={1.9} aria-hidden="true" className={refreshing ? "hh-refresh__spin" : undefined} />{refreshing ? "Refreshing" : "Refresh"}
      </button>
    </div>}
  </section>;
}

function change(current, previous) {
  if (!previous) return null;
  const pct = Math.round(((current - previous) / previous) * 100);
  return pct;
}

function ChartTip({ active, payload }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return <div className="hh-tip"><span>{dayFull(point.date)}</span><b>{rupees(point.value)}</b><span>{count(point.orders, "order")}</span></div>;
}

function Pulse({ overviewPath }) {
  const [days, setDays] = useState(30);
  const load = useCallback(() => hubService.getContentInsights(days), [days]);
  const { data, loading, error, reload } = useAsyncResource(load, { errorMessage: "Couldn't load the order figures." });
  const series = data?.series || [];
  const totals = data?.totals || { orders: 0, value: 0, collected: 0 };
  const previous = data?.previous || {};
  const facts = [
    { label: "Orders", value: totals.orders.toLocaleString("en-IN"), delta: change(totals.orders, previous.orders) },
    { label: "Order value", value: rupees(totals.value), delta: change(totals.value, previous.value) },
    { label: "Collected", value: rupees(totals.collected), delta: change(totals.collected, previous.collected) },
  ];
  // The best day is named only when one day clearly stands out.
  const ranked = [...series].sort((a, b) => b.value - a.value);
  const best = ranked[0]?.value > 0 && ranked[0].value > (ranked[1]?.value || 0) ? ranked[0] : null;
  const summary = data ? `${count(totals.orders, "order")} worth ${rupees(totals.value)} in the last ${days} days.${best ? ` Best day: ${dayFull(best.date)}, ${rupees(best.value)}.` : ""}` : "";

  return <section className="hh-panel hh-pulse" aria-labelledby="hh-pulse-title">
    <div className="hh-pulse__head">
      <h2 id="hh-pulse-title" className="hh-panel__title">Orders and value</h2>
      <Segmented label="Period" value={days} onChange={setDays} options={PERIODS} />
    </div>
    {error && !data ? <p role="alert" className="hh-pulse__error">{error} <button type="button" onClick={() => reload()}>Try again</button></p> : <>
      <dl className="hh-facts">
        {facts.map((fact) => <div key={fact.label}>
          <dt>{fact.label}</dt>
          <dd>
            <span className="hh-facts__value">{loading && !data ? <span className="hub-skeleton hh-facts__skeleton" role="img" aria-label="Loading" /> : fact.value}</span>
            {data && fact.delta !== null && fact.delta !== 0 && <span className="hh-facts__delta" data-direction={fact.delta > 0 ? "up" : "down"}>
              {fact.delta > 0 ? "+" : "−"}{Math.abs(fact.delta)}%<span className="sr-only"> compared with the {days} days before</span>
            </span>}
          </dd>
        </div>)}
      </dl>
      {data && totals.value > 0 && <div className="hh-collect">
        <div className="hh-collect__bar" aria-hidden="true"><span style={{ transform: `scaleX(${Math.min(1, totals.collected / totals.value)})` }} /></div>
        <p>{Math.round(Math.min(1, totals.collected / totals.value) * 100)}% of the order value collected, {rupees(Math.max(0, totals.value - totals.collected))} still to come in.</p>
      </div>}
      <div className="hh-pulse__plot" role="img" aria-label={summary || "Loading the order chart"}>
        {loading && !data ? <span className="hub-skeleton hh-pulse__skeleton" />
          : <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 6, right: 4, bottom: 0, left: 4 }}>
              <defs>
                <linearGradient id="hh-pulse-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--hh-ink)" stopOpacity={0.16} />
                  <stop offset="100%" stopColor="var(--hh-ink)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="date" tickFormatter={dayShort} tick={{ fontSize: 11, fill: "var(--color-text-subtle)" }} tickLine={false} axisLine={false} padding={{ left: 14, right: 14 }}
                interval={series.length > 31 ? 14 : series.length > 7 ? 6 : 0} minTickGap={16} />
              <Tooltip content={<ChartTip />} cursor={{ stroke: "var(--color-border)", strokeWidth: 1 }} />
              <Area type="monotone" dataKey="value" stroke="var(--hh-ink)" strokeWidth={2} fill="url(#hh-pulse-fill)"
                activeDot={{ r: 4, strokeWidth: 2, stroke: "var(--color-surface)" }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>}
      </div>
      <p className="hh-pulse__foot">{summary && <span>{summary}</span>}<Link to={overviewPath} className="hh-link">Open the full overview</Link></p>
    </>}
  </section>;
}

function ModuleDirectory({ modules, figures, loading }) {
  return <section className="hh-panel hh-modules" aria-labelledby="hh-modules-title">
    <h2 id="hh-modules-title" className="hh-panel__title">Your modules</h2>
    <ul className="hh-modules__list">
      {modules.map((module) => {
        const Icon = ICONS[module.key] || Layers3;
        const figure = moduleFigure(module.key, figures);
        return <li key={module.key}>
          <Link to={module.path} className="hh-module">
            <span className="hh-module__icon"><Icon size={18} strokeWidth={1.75} aria-hidden="true" /></span>
            <span className="hh-module__name">
              <span className="hh-module__title">{module.name}</span>
              <span className="hh-module__about">{module.description}</span>
            </span>
            <span className="hh-module__figure" data-calm={figure?.calm || undefined}>
              {figure ? <>
                <span className="hh-module__value">{figure.value}</span>
                <span className="hh-module__unit">{figure.unit}{figure.note ? <span className="hh-module__note">{figure.note}</span> : null}</span>
              </> : loading ? <span className="hub-skeleton hh-module__skeleton" role="img" aria-label="Loading" /> : <span className="hh-module__unit">{levelLabel(module.level)}</span>}
            </span>
            <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden="true" className="hh-module__go" />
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
  return <section className="hh-panel hh-activity" aria-labelledby="hh-activity-title">
    <div className="hh-activity__head">
      <h2 id="hh-activity-title" className="hh-panel__title">Recent activity</h2>
      <Link to="/admin/activity" className="hh-link">See all</Link>
    </div>
    {loading && !data ? <div className="hh-waiting__skeleton" role="img" aria-label="Loading">{[0, 1, 2, 3].map((index) => <span key={index} className="hub-skeleton" />)}</div>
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
  const items = waitingItems(figures);
  const waitingLoading = live.loading && !live.data;
  const showsOrders = modules.some((module) => module.key === "content");

  return <div className="hh">
    <Briefing name={firstName} items={items} loading={waitingLoading} />

    {error && <p role="alert" className="hh-error">{error} <button type="button" onClick={() => reload()}>Try again</button></p>}
    {!loading && !error && modules.length === 0 && <EmptyState title="No modules yet" description="Ask an admin to give you access to the modules you work in." />}

    {modules.length > 0 && <>
      <div className={`hh-row${showsOrders ? "" : " hh-row--single"}`}>
        {showsOrders && <Pulse overviewPath={user?.role === "admin" ? "/admin" : "/staff"} />}
        <WaitingList items={items} loading={waitingLoading} updatedAt={live.data?.at} onRefresh={() => live.reload(true)} refreshing={live.refreshing} />
      </div>
      <div className={`hh-row hh-row--lower${isHubOwner(user) ? "" : " hh-row--single"}`}>
        <ModuleDirectory modules={modules} figures={figures} loading={waitingLoading} />
        {isHubOwner(user) && <RecentActivity />}
      </div>
    </>}
  </div>;
}
