import useOrderStatusRefresh from "../../hooks/useOrderStatusRefresh";
import useAsyncResource from "../../hooks/useAsyncResource";
import useCollectionPaymentRefresh from "../../hooks/useCollectionPaymentRefresh";
import StatusBadge from "../../components/OrderStatusBadge";
import { useCallback, useEffect, useMemo, useState } from "react";

import { ArrowRight, Check, ClipboardList } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { CompactBand, EmptyState, RefreshButton, Segmented } from "../../components/dash";
import { attentionItems } from "../../utils/orderAttention";
import ModuleState from "../../components/dash/ModuleState";
import { formatCompactRupees } from "../../utils/money";
import hubService from "../../services/hubService";
import "./admin-overview.css";

import adminOrderService from "../../services/adminOrderService";
import adminUserService from "../../services/adminUserService";

const AdminDashboard = () => {

  const readDashboard = useCallback(async () => {
    const [orderResponse, userResponse] = await Promise.all([
      adminOrderService.getAdminOrders(), adminUserService.getUsers(),
    ]);
    const orders = orderResponse?.orders || orderResponse?.data?.orders || [];
    const users = userResponse?.users || userResponse?.data?.users || [];
    return { orders: Array.isArray(orders) ? orders : [], users: Array.isArray(users) ? users : [] };
  }, []);
  const { data: { orders, users }, loading, error, failed, reload: loadDashboard } = useAsyncResource(readDashboard,
    { initialData: { orders: [], users: [] }, errorMessage: "Unable to load dashboard data." });
  useCollectionPaymentRefresh(orders, loadDashboard);
  useOrderStatusRefresh(loadDashboard);
  useEffect(() => {
    const refresh = () => loadDashboard(true);
    window.addEventListener("orders:archive-changed", refresh);
    return () => { window.removeEventListener("orders:archive-changed", refresh); };
  }, [loadDashboard]);

  /* =========================================================
     NORMALIZED ORDERS
  ========================================================= */

  const normalizedOrders = useMemo(() => {
    return orders.map((order) => ({
      ...order,
      normalizedOrderStatus: String(
        order.orderStatus || "pending",
      ).toLowerCase(),

      normalizedPaymentStatus: String(
        order.paymentStatus || "pending",
      ).toLowerCase(),

      normalizedPaymentMethod: String(order.paymentMethod || "").toLowerCase(),

      normalizedCodPinStatus: String(order.codPinStatus || "").toLowerCase(),
    }));
  }, [orders]);

  /* =========================================================
     STATISTICS
  ========================================================= */

  const totalClients = useMemo(() => {
    return users.filter(
      (user) => String(user.role || "").toLowerCase() === "client",
    ).length;
  }, [users]);

  const totalOrders = normalizedOrders.length;

  const inProgressOrders = useMemo(() => {
    return normalizedOrders.filter((order) =>
      ["in_progress"].includes(
        order.normalizedOrderStatus,
      ),
    ).length;
  }, [normalizedOrders]);

  // One row per order that needs a step, with every issue it has (utils/orderAttention.js).
  const attentionList = useMemo(() => attentionItems(normalizedOrders, { root: "/admin/orders" }), [normalizedOrders]);
  const attention = attentionList.length;
  const codOut = useMemo(() => normalizedOrders.filter((order) => order.normalizedPaymentMethod === "cod" && !["cancelled", "rejected"].includes(order.normalizedOrderStatus)
    && !["paid", "collected"].includes(order.normalizedPaymentStatus)).reduce((sum, order) => sum + Number(order.amount || 0), 0), [normalizedOrders]);

  const pendingCodOrders = useMemo(() => {
    return normalizedOrders.filter((order) => {
      if (order.normalizedPaymentMethod !== "cod" || order.normalizedOrderStatus === "cancelled") {
        return false;
      }

      const paymentCompleted =
        order.normalizedPaymentStatus === "paid" ||
        order.normalizedPaymentStatus === "collected";

      return !paymentCompleted;
    }).length;
  }, [normalizedOrders]);

  const statusSegments = useMemo(() => {
    const count = (statuses) => normalizedOrders.filter((order) => statuses.includes(order.normalizedOrderStatus)).length;
    return [
      { key: "pending", label: "Pending", value: count(["pending"]), tone: "warning", to: "/admin/orders?status=pending" },
      { key: "processing", label: "Processing", value: count(["processing", "confirmed"]), tone: "info", to: "/admin/orders?status=processing" },
      { key: "in_progress", label: "In progress", value: count(["in_progress"]), tone: "progress", to: "/admin/orders?status=in_progress" },
      { key: "on_hold", label: "On hold", value: count(["on_hold"]), tone: "neutral", to: "/admin/orders?status=on_hold" },
      { key: "completed", label: "Completed", value: count(["completed", "delivered"]), tone: "success", to: "/admin/orders?status=completed" },
      { key: "cancelled", label: "Cancelled", value: count(["cancelled", "rejected"]), tone: "muted", to: "/admin/orders?status=cancelled" },
    ];
  }, [normalizedOrders]);

  /* =========================================================
     RECENT ORDERS
  ========================================================= */

  const recentOrders = useMemo(() => {
    return [...normalizedOrders]
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 5);
  }, [normalizedOrders]);

  const [days, setDays] = useState(7);
  // The first load failed: there is nothing to count, so figures say "—" and lists say they couldn't load.
  const figure = (value) => (failed ? "—" : value.toLocaleString("en-IN"));

  return (
    <div className="ov">
      <CompactBand start updated title="Overview" loading={loading} placeholders={4}
        actions={<RefreshButton auto={false} onClick={() => loadDashboard(true)} busy={loading} failed={failed} />}
        figures={[
          { key: "attention", label: "Needs attention", value: figure(attention), note: failed ? "Couldn't load" : attention === 1 ? "1 order" : `${attention.toLocaleString("en-IN")} orders` },
          { key: "progress", label: "In progress", value: figure(inProgressOrders), to: "/admin/orders?status=in_progress" },
          { key: "cod", label: "COD to collect", value: figure(pendingCodOrders), note: failed ? undefined : pendingCodOrders ? `${formatCompactRupees(codOut)} outstanding` : "Nothing out", to: "/admin/cod?filter=pending" },
          { key: "clients", label: "Clients", value: figure(totalClients), note: failed ? undefined : `${totalOrders.toLocaleString("en-IN")} ${totalOrders === 1 ? "order" : "orders"}`, to: "/admin/users" },
        ]} />

      {/* A refresh failed but the last load's figures are still here: say so, keep them. */}
      {error && !failed && <div role="alert" className="ov-error">
        <p>Couldn't refresh the orders, so these figures are from your last load.</p>
        <button type="button" onClick={() => loadDashboard(true)}>Try again</button>
      </div>}

      <div className="ov-row">
        <AttentionTable items={attentionList} loading={loading} failed={failed} detail={error} onRetry={() => loadDashboard()} />
        <StatusPanel segments={statusSegments} loading={loading} failed={failed} days={days} onDays={setDays} />
      </div>

      <section className="ov-panel" aria-labelledby="ov-recent">
        <div className="ov-panel__head"><h2 id="ov-recent">Recent orders</h2><Link to="/admin/orders" className="ov-more">All orders<ArrowRight size={15} aria-hidden="true" /></Link></div>
        {loading ? <div className="ov-skeleton" role="img" aria-label="Loading recent orders">{[0, 1, 2].map((index) => <span key={index} className="hub-skeleton" />)}</div>
          : failed ? <ModuleState compact what="recent orders" onRetry={() => loadDashboard()} />
          : recentOrders.length === 0 ? <EmptyState icon={ClipboardList} title="No orders yet" description="New client orders show up here." />
            : <div className="ov-table-wrap">
              <table className="ov-table">
                <thead><tr><th>Order ID</th><th>Client</th><th>Service</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>{recentOrders.map((order) => <RecentOrderRow key={order._id || order.id} order={order} />)}</tbody>
              </table>
            </div>}
      </section>

      <Breakdown days={days} />
    </div>
  );
};

const clientOf = (order) => order.client?.name || order.client?.username || order.client?.email || "Client";
const serviceOf = (order) => order.serviceSnapshot?.name || order.service?.name || order.items?.[0]?.serviceSnapshot?.name || "Service";
const money = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

// How long something has waited: minutes, hours, days or weeks, as short as the design's "2h".
const age = (date) => {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(date || Date.now()).getTime()) / 60000));
  if (minutes < 60) return `${Math.max(1, minutes)}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  return days < 14 ? `${days}d` : `${Math.round(days / 7)}w`;
};
const ageWords = (date) => {
  const text = age(date);
  const n = parseInt(text, 10);
  const unit = { m: "minute", h: "hour", d: "day", w: "week" }[text.slice(-1)];
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
};
const SHOWN_ROWS = 8;

// Needs attention: one row per order. The order and client lead, then every issue it has, who has it,
// how long the first issue has waited and one step. Only the most urgent row's step is a solid button.
function AttentionTable({ items, loading, failed, detail, onRetry }) {
  const shown = items.slice(0, SHOWN_ROWS);
  const total = items.length;
  return <section className="ov-panel ov-attention" aria-labelledby="ov-attention">
    <div className="ov-panel__head"><h2 id="ov-attention">Needs attention{loading || failed ? "" : ` (${total.toLocaleString("en-IN")})`}</h2></div>
    {loading ? <div className="ov-skeleton" role="img" aria-label="Loading">{[0, 1, 2, 3].map((index) => <span key={index} className="hub-skeleton" />)}</div>
      : failed ? <ModuleState compact what="orders" detail={detail} onRetry={onRetry} />
      : !shown.length ? <p className="ov-clear"><span className="ov-clear__tick"><Check size={15} strokeWidth={2.2} aria-hidden="true" /></span>Nothing needs attention. Overdue, unassigned and unpaid orders show up here.</p>
        : <>
          <div className="ov-table-wrap">
            <table className="ov-table ov-table--attention">
              <thead><tr><th>Order</th><th>Issue</th><th>Assigned</th><th>Waiting</th><th><span className="sr-only">Next step</span></th></tr></thead>
              <tbody>{shown.map((item, index) => <tr key={item.id}>
                <td data-label="Order"><Link to={item.to} className="ov-ref ov-ref--lead">{item.order?.orderNumber || "Order"}</Link><span className="ov-client">{clientOf(item.order || {})}</span></td>
                <td data-label="Issue"><ul className="ov-issues">{item.issues.map((issue) => <li key={issue.kind} className="ov-issue" data-tone={issue.tone}>{issue.label}</li>)}</ul></td>
                <td data-label="Assigned" className="ov-owner" data-none={!item.owner || undefined}>{item.owner || <><span aria-hidden="true">—</span><span className="sr-only">Not assigned</span></>}</td>
                <td data-label="Waiting" className="ov-num ov-quiet"><span aria-hidden="true">{age(item.since)}</span><span className="sr-only">{ageWords(item.since)}</span></td>
                <td className="ov-act"><Link to={item.action.to} className={`dashboard-action ${index === 0 ? "dashboard-action--primary" : "dashboard-action--secondary"} ov-btn`}
                  aria-label={`${item.action.label}: ${item.order?.orderNumber || "order"}`}>{item.action.label}</Link></td>
              </tr>)}</tbody>
            </table>
          </div>
          {/* Phones show the first three, so they get "See all" sooner. */}
          {total > 3 && <Link to="/admin/orders" className="ov-more ov-more--foot" data-desktop={total > shown.length || undefined}>See all {total.toLocaleString("en-IN")} in Orders<ArrowRight size={15} aria-hidden="true" /></Link>}
        </>}
  </section>;
}

// The same colours as the order badges (components/OrderStatusBadge.jsx): amber while it waits or is
// held, green while it is worked on or done, grey once stopped.
const TONES = { pending: "warning", on_hold: "warning", processing: "success", in_progress: "success", completed: "success", cancelled: "neutral" };

// Every order now, by status, as one labelled bar; then the period's order value, collected, orders
// and average. The period switch sits with the figures it changes.
function StatusPanel({ segments, loading, failed, days, onDays }) {
  const load = useCallback(() => hubService.getContentInsights(days), [days]);
  const insights = useAsyncResource(load, { errorMessage: "Couldn't load the order figures." });
  const shown = segments.filter((segment) => segment.value > 0);
  const totals = insights.data?.totals || { orders: 0, value: 0, collected: 0 };
  const average = totals.orders ? totals.value / totals.orders : 0;
  return <section className="ov-panel ov-status" aria-labelledby="ov-status">
    <div className="ov-panel__head"><h2 id="ov-status">Orders by status</h2><span className="ov-muted">All orders now</span></div>
    {loading ? <span className="hub-skeleton ov-bar-skeleton" role="img" aria-label="Loading" />
      : failed ? <p className="ov-muted">Couldn't load orders.</p>
      : shown.length ? <ul className="ov-bar" aria-label="All orders now, by status">
        {shown.map((segment) => <li key={segment.key} style={{ flexGrow: segment.value }} data-tone={TONES[segment.key] || "neutral"}>
          <Link to={segment.to} title={`${segment.label}: ${segment.value}`}><span className="ov-bar__text">{segment.label}: {segment.value.toLocaleString("en-IN")}</span></Link>
        </li>)}
      </ul> : <p className="ov-muted">No orders yet.</p>}
    <div className="ov-period">
      <span>Money in the period</span>
      <Segmented label="Period" value={days} onChange={onDays} options={[7, 30, 90].map((value) => ({ value, label: <><span aria-hidden="true">{value}d</span><span className="sr-only">{value} days</span></> }))} />
    </div>
    {insights.error && !insights.data ? <p role="alert" className="ov-muted">{insights.error} <button type="button" className="underline" onClick={() => insights.reload()}>Try again</button></p>
      : <dl className="ov-figures" aria-busy={insights.loading || undefined}>
        {[["Order value", money(totals.value)], ["Collected", money(totals.collected)], ["Orders", totals.orders.toLocaleString("en-IN")], ["Average order", money(Math.round(average))]].map(([label, value]) =>
          <div key={label}><dt>{label}</dt><dd>{insights.loading && !insights.data ? <span className="hub-skeleton ov-figure-skeleton" /> : value}</dd></div>)}
      </dl>}
  </section>;
}

const daysText = (n) => (n < 1 ? "Under a day" : `${Math.round(n * 10) / 10} ${Math.round(n) === 1 ? "day" : "days"}`);

// Analytics breakdown: top services and clients, open work by person, and three period figures.
function Breakdown({ days }) {
  const load = useCallback(() => hubService.getContentBreakdown(days), [days]);
  const { data, loading, error, reload } = useAsyncResource(load, { errorMessage: "Couldn't load the breakdown." });
  const list = (title, rows, empty) => <section className="ov-card" aria-label={title}>
    <h3>{title}</h3>
    {loading && !data ? <span className="hub-skeleton ov-card__skeleton" role="img" aria-label="Loading" />
      : rows.length ? <dl>{rows.map((row) => <div key={row.key}><dt>{row.name}</dt><dd>{row.value}</dd></div>)}</dl>
        : <p className="ov-muted">{empty}</p>}
  </section>;
  const workload = data?.workload || { people: [], unassigned: 0 };
  const clients = data?.clients || { total: 0, returning: 0 };
  const turnaround = data?.turnaround || { completed: 0, medianDays: null };
  const unpaid = data?.unpaid || { orders: 0, amount: 0 };
  return <section className="ov-panel" aria-labelledby="ov-breakdown">
    <div className="ov-panel__head"><h2 id="ov-breakdown">Analytics breakdown</h2><span className="ov-muted">Last {days} days</span></div>
    {error && !data ? <p role="alert" className="ov-muted">{error} <button type="button" className="underline" onClick={() => reload()}>Try again</button></p>
      : <div className="ov-cards">
        {list("Top services", (data?.topServices || []).slice(0, 4).map((row) => ({ key: row.name, name: row.name, value: money(row.value) })), `No orders in ${days} days.`)}
        {list("Top clients", (data?.topClients || []).slice(0, 4).map((row) => ({ key: row.id, name: row.name, value: money(row.value) })), `No orders in ${days} days.`)}
        {list("Open work by person", [
          ...workload.people.slice(0, 4).map((person) => ({ key: person.id, name: person.name, value: person.open.toLocaleString("en-IN") })),
          ...(workload.unassigned ? [{ key: "none", name: "Not assigned", value: workload.unassigned.toLocaleString("en-IN") }] : []),
        ], "No open orders.")}
        <section className="ov-card ov-card--figures" aria-label="Clients and payments">
          {loading && !data ? <span className="hub-skeleton ov-card__skeleton" role="img" aria-label="Loading" />
            : <dl>
              <div><dt>Returning clients</dt><dd>{clients.total ? `${clients.returning} of ${clients.total}` : "0"}</dd></div>
              <div><dt>Completion time</dt><dd>{turnaround.medianDays === null ? "None completed" : daysText(turnaround.medianDays)}</dd></div>
              <div><dt>Waiting for payment</dt><dd>{money(unpaid.amount)}</dd></div>
            </dl>}
        </section>
      </div>}
  </section>;
}

// The whole row opens the order; the order number is the real link for keyboards and screen readers.
const RecentOrderRow = ({ order }) => {
  const navigate = useNavigate();
  const to = `/admin/orders/${order._id || order.id}`;
  return (
    <tr className="ov-click" onClick={(event) => { if (!event.target.closest("a")) navigate(to); }}>
      <td data-label="Order"><Link to={to} className="ov-ref">{order.orderNumber || "—"}</Link></td>
      <td data-label="Client" className="ov-strong">{clientOf(order)}</td>
      <td data-label="Service">{serviceOf(order)}</td>
      <td data-label="Amount" className="ov-num">{money(order.amount)}</td>
      <td data-label="Status"><StatusBadge status={order.normalizedOrderStatus} /></td>
    </tr>
  );
};

export default AdminDashboard;
