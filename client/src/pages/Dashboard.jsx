import AdCreditWallet from "../components/AdCreditWallet";
import useOrderStatusRefresh from "../hooks/useOrderStatusRefresh";
import useAsyncResource from "../hooks/useAsyncResource";
import useCollectionPaymentRefresh from "../hooks/useCollectionPaymentRefresh";
import ClientOrderStatus from "../components/ClientOrderStatus";
import PaymentPinDialog from "../components/PaymentPinDialog";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Check, ChevronRight, ClipboardCheck, CreditCard, ExternalLink, KeyRound, MessageCircle, Phone, Plus } from "lucide-react";
import ModuleState from "../components/dash/ModuleState";
import { Panel, RecordLink, SectionHeader, SkeletonRows, SkeletonLine } from "../components/dash";
import "./client-home.css";
import { SUPPORT_PHONE, SUPPORT_WHATSAPP, supportTel } from "../utils/support";
import { formatCompactRupees } from "../utils/money";

import { useAuth } from "../context/authSessionContext";
import { Link } from "react-router-dom";
import orderService from "../services/orderService";
import serviceService from "../services/serviceService";
import { getPriceHint } from "./new-order/pricing";
import { getServiceCategory } from "./new-order/orderPayload";
import { canUseOrderPaymentPin } from "../utils/paymentPin";
import { waitingReview } from "../utils/orderReview";
import { orderSubject } from "../utils/orderResources";

/** The order number, led by the website or project from the brief when the client gave one. */
const refOf = (order) => [orderSubject(order), order.orderNumber].filter(Boolean).join(" · ");

const Dashboard = () => {
  const { user } = useAuth();
  const [pinOrder, setPinOrder] = useState(null);


  /* =========================================================
     LOAD ORDERS
  ========================================================= */

  const readOrders = useCallback(async () => {
    const response = await orderService.getMyOrders();
    const data = response?.orders || response?.data?.orders || [];
    return Array.isArray(data) ? data : [];
  }, []);
  const { data: orders, loading, error, failed, reload: loadOrders } = useAsyncResource(readOrders,
    { initialData: [], errorMessage: "Unable to load dashboard data." });
  useCollectionPaymentRefresh(orders, loadOrders);
  useOrderStatusRefresh(loadOrders);

  /* What the client has ordered and paid. Cancelled orders count in neither money figure. */
  const stats = useMemo(() => {
    const live = orders.filter((order) => !CLOSED.includes(statusOf(order)));
    const paid = live.filter(isPaid);
    const unpaid = live.filter((order) => !isPaid(order));
    return {
      open: live.filter((order) => !DONE.includes(statusOf(order))).length,
      completed: live.filter((order) => DONE.includes(statusOf(order))).length,
      paid: paid.reduce((sum, order) => sum + Number(order.amount || 0), 0),
      toPay: unpaid.reduce((sum, order) => sum + Number(order.amount || 0), 0),
      unpaid: unpaid.length,
    };
  }, [orders]);

  const needs = useMemo(() => needsYou(orders, user), [orders, user]);
  // Orders still in the works, newest first, each with what happens next.
  const activeOrders = useMemo(() => orders.filter((order) => !DONE.includes(statusOf(order)) && !CLOSED.includes(statusOf(order)))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5), [orders]);
  const deliveries = useMemo(() => recentDeliveries(orders), [orders]);

  const firstName = user?.name?.split(" ")[0] || "there";

  return (
    <div className="ch">
      <Hero firstName={firstName} loading={loading} failed={failed} orders={orders} needs={needs} stats={stats} />

      {/* A refresh failed: keep what was loaded and say so. A failed first load is shown below instead. */}
      {error && !failed && <div role="alert" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger-border bg-danger-bg px-4 py-3">
        <p className="text-sm text-red-700">Couldn't refresh your orders, so these are from your last visit.</p>
        <button type="button" onClick={() => loadOrders(true)} className="text-sm font-medium text-red-700 underline underline-offset-4">Try again</button>
      </div>}

      <div className="ch-grid">
      <div className="ch-main">
      {/* Only when something waits on them: with nothing to do, the greeting already says so. */}
      {(loading || needs.length > 0) && <NeedsYou loading={loading} items={needs} onEnterPin={setPinOrder} />}

      {/* A first visit: what can be ordered; the greeting's New order is the one action. */}
      {!loading && !failed && orders.length === 0 ? <FirstOrder /> : <>
      <SectionHeader title="Active orders" to="/dashboard/orders" linkLabel="All orders" />
      {loading ? <SkeletonRows rows={3} label="Loading your orders" />
        : failed ? <ModuleState compact what="your orders" detail={error} onRetry={() => loadOrders()} />
        : activeOrders.length === 0 ? <Panel className="px-4 py-4 text-sm text-text-body sm:px-5">Nothing is in the works right now. <Link to="/dashboard/new-order" className="font-medium text-text-primary underline underline-offset-4">Place a new order</Link></Panel>
        : <Panel className="divide-y divide-zinc-100">
          {activeOrders.map((order) => <ActiveOrder key={idOf(order)} order={order}
            onEnterPin={canUseOrderPaymentPin(order, user) ? setPinOrder : undefined} />)}
        </Panel>}
      </>}

      </div>

      {/* Beside the work: money held for ads, who to call, and what was delivered lately. */}
      <aside className="ch-side" aria-label="Your account">
      <AdCreditWallet hideWhenEmpty />

      <section className="ch-help" aria-labelledby="ch-help-title">
        <h2 id="ch-help-title" className="ch-help__title">Need help with an order?</h2>
        <p className="ch-help__text">For payments, deliveries or anything else about an order, call or message our team.</p>
        <div className="ch-help__actions">
          <a href={supportTel} className="dashboard-action dashboard-action--secondary ch-help__call"><Phone size={15} aria-hidden="true" />{SUPPORT_PHONE}</a>
          <a href={SUPPORT_WHATSAPP} target="_blank" rel="noopener noreferrer" className="dashboard-action dashboard-action--secondary ch-help__call"><MessageCircle size={15} aria-hidden="true" />WhatsApp</a>
        </div>
      </section>

      {!loading && deliveries.length > 0 && <section aria-label="Recent deliveries" className="ch-side__block">
        <SectionHeader title="Recent deliveries" to="/dashboard/orders?tab=done" linkLabel="All delivered" />
        <Panel className="divide-y divide-zinc-100">
          {deliveries.map((item) => <div key={idOf(item.order)} className="flex flex-col gap-2.5 px-4 py-3.5 sm:px-5">
            <Link to={`/dashboard/orders/${idOf(item.order)}`} className="group min-w-0">
              <span className="block truncate text-sm font-medium text-text-primary group-hover:underline group-hover:underline-offset-4">{nameOf(item.order)}</span>
              <span className="mt-0.5 block text-sm text-text-muted">{refOf(item.order)} · Delivered {shortDate(item.at)}</span>
            </Link>
            <a href={item.order.deliveryLink} target="_blank" rel="noopener noreferrer"
              className="dashboard-action dashboard-action--secondary dashboard-action--compact self-start">Open delivery<ExternalLink size={14} aria-hidden="true" /></a>
          </div>)}
        </Panel>
      </section>}
      </aside>
      </div>

      {pinOrder && canUseOrderPaymentPin(pinOrder, user) && (
        <PaymentPinDialog
          key={`${pinOrder._id || pinOrder.id}:${pinOrder.codPinGeneratedAt}`}
          order={pinOrder}
          onClose={() => setPinOrder(null)}
          onVerified={() => {
            setPinOrder(null);
            loadOrders(true);
          }}
        />
      )}
    </div>
  );
};

const today = () => new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" }).format(new Date());
const plural = (n, one, many = `${one}s`) => `${n.toLocaleString("en-IN")} ${n === 1 ? one : many}`;

/**
 * The top of the client's Home: a light panel with the greeting, what waits on them in one line,
 * the two things they come here to do, and their orders and money as four figures along the
 * bottom. Each figure that has a list opens it.
 */
function Hero({ firstName, loading, failed, orders, needs, stats }) {
  // The exact amount goes under a compact figure, unless the figure is exact already.
  const exactIf = (value) => (formatCompactRupees(value) === rupees(value) ? "" : rupees(value));
  const status = loading ? null : failed ? "We couldn't load your orders just now."
    : needs.length ? `${plural(needs.length, "thing needs", "things need")} your attention.`
      : orders.length ? "You're all set. Nothing needs you right now." : "Place your first order to get started.";
  const figures = [
    { key: "open", label: "Open orders", value: stats.open.toLocaleString("en-IN"), note: "In the works", to: "/dashboard/orders?tab=open" },
    { key: "done", label: "Completed", value: stats.completed.toLocaleString("en-IN"), note: "Delivered to you", to: "/dashboard/orders?tab=done" },
    { key: "paid", label: "Paid", value: formatCompactRupees(stats.paid), note: exactIf(stats.paid) ? `${exactIf(stats.paid)} so far` : "So far", exact: rupees(stats.paid) },
    { key: "due", label: "To pay", value: formatCompactRupees(stats.toPay), exact: rupees(stats.toPay),
      note: !stats.unpaid ? "Nothing due" : exactIf(stats.toPay) ? `${exactIf(stats.toPay)} on ${plural(stats.unpaid, "order")}` : `On ${plural(stats.unpaid, "order")}`, to: stats.unpaid ? "/dashboard/orders" : undefined },
  ];
  return <header className={loading || orders.length > 0 ? "ch-hero" : "ch-hero ch-hero--plain"}>
    <div className="ch-hero__top">
      <div className="ch-hero__intro">
        <p className="ch-hero__date">{today()}</p>
        <h1 className="ch-hero__title">Hello, {firstName}.</h1>
        <p className="ch-hero__status" aria-live="polite">
          {loading ? <SkeletonLine label="Checking your orders" width="16rem" /> : <>
            {needs.length > 0 && <span className="ch-hero__dot" aria-hidden="true" />}{status}
          </>}
        </p>
      </div>
      <div className="ch-hero__actions">
        {orders.length > 0 && <Link to="/dashboard/orders" className="dashboard-action dashboard-action--secondary">View orders</Link>}
        <Link to="/dashboard/new-order" className="dashboard-action dashboard-action--primary"><Plus size={16} aria-hidden="true" />New order</Link>
      </div>
    </div>
    {loading ? <div className="ch-figures" aria-hidden="true">{figures.map((figure) => <div key={figure.key} className="ch-figure">
      <span className="hub-skeleton ch-figure__skeleton" /><span className="hub-skeleton ch-figure__skeleton ch-figure__skeleton--value" /></div>)}</div>
      : orders.length > 0 && <ul className="ch-figures">
        {figures.map((figure) => {
          const body = <>
            <span className="ch-figure__label">{figure.label}</span>
            <span className="ch-figure__value">
              <span aria-hidden={figure.exact ? "true" : undefined}>{figure.value}</span>{figure.exact && <span className="sr-only">{figure.exact}</span>}
            </span>
            <span className="ch-figure__note">{figure.note}</span>
          </>;
          return <li key={figure.key}>{figure.to
            ? <Link to={figure.to} className="ch-figure ch-figure--link">{body}</Link>
            : <div className="ch-figure">{body}</div>}</li>;
        })}
      </ul>}
  </header>;
}

const DONE = ["completed", "delivered"];
const CLOSED = ["cancelled", "rejected"];
const DELIVERED_RECENTLY_DAYS = 14;
const statusOf = (order) => String(order.orderStatus || "pending").toLowerCase();
const isPaid = (order) => ["paid", "collected"].includes(String(order.paymentStatus || "").toLowerCase());
const rupees = (value) => `₹${Math.round(Number(value) || 0).toLocaleString("en-IN")}`;
const shortDate = (value) => new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const nameOf = (order) => order.serviceSnapshot?.name || order.service?.name || "your order";
const idOf = (order) => order._id || order.id;

// When the order last moved to completed: its status history first, then its last update.
function deliveredAt(order) {
  const done = (order.statusHistory || []).filter((entry) => DONE.includes(entry.newStatus)).at(-1);
  return new Date(done?.changedAt || order.completedAt || order.updatedAt || order.createdAt || 0);
}

/**
 * The steps waiting on the client, most pressing first: a PIN our team handed over,
 * an online payment, then deliveries to approve.
 */
function needsYou(orders, user) {
  const items = [];
  for (const order of orders) {
    const status = statusOf(order);
    if (CLOSED.includes(status)) continue;
    if (canUseOrderPaymentPin(order, user)) {
      items.push({ key: `pin:${idOf(order)}`, rank: 0, order, kind: "pin", icon: KeyRound,
        title: `Enter the payment PIN for ${nameOf(order)}`,
        detail: `${refOf(order)} · Our team gives you this PIN when they collect ${rupees(order.amount)}.` });
    } else if (order.paymentMethod === "online" && !isPaid(order)) {
      items.push({ key: `pay:${idOf(order)}`, rank: 1, order, kind: "pay", icon: CreditCard,
        title: `Pay ${rupees(order.amount)} for ${nameOf(order)}`,
        detail: `${refOf(order)} · Placed ${shortDate(order.createdAt)}` });
    }
    const review = waitingReview(order);
    if (review) {
      items.push({ key: `review:${idOf(order)}`, rank: 2, order, kind: "review", icon: ClipboardCheck,
        title: `Review ${review === 1 ? "a delivery" : `${review} deliveries`} for ${nameOf(order)}`,
        detail: `${refOf(order)} · Approve it or ask for changes` });
    }
  }
  return items.sort((a, b) => a.rank - b.rank);
}

/** Work delivered in the last two weeks, newest first. */
function recentDeliveries(orders) {
  return orders.filter((order) => DONE.includes(statusOf(order)) && order.deliveryLink)
    .map((order) => ({ order, at: deliveredAt(order) }))
    .filter((item) => Date.now() - item.at.getTime() <= DELIVERED_RECENTLY_DAYS * 86400000)
    .sort((a, b) => b.at - a.at).slice(0, 3);
}

// Each kind gets its own room, so a long list of payments never hides a new delivery.
const SHOWN_PER_KIND = 3;
const KIND_MORE = { pay: (n) => `${n} more ${n === 1 ? "order" : "orders"} to pay`, review: (n) => `${n} more ${n === 1 ? "order" : "orders"} to review` };

function shownNeeds(items) {
  const rows = [];
  for (const kind of ["pin", "pay", "review"]) {
    const all = items.filter((item) => item.kind === kind);
    const cap = kind === "pin" ? all.length : SHOWN_PER_KIND;
    rows.push(...all.slice(0, cap));
    if (all.length > cap) rows.push({ key: `more:${kind}`, more: KIND_MORE[kind](all.length - cap), to: kind === "pay" ? "/dashboard/orders?tab=topay" : "/dashboard/orders?tab=open" });
  }
  return rows;
}

/** The services a new client can order, grouped by category, from the live catalogue. */
function FirstOrder() {
  const [services, setServices] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    serviceService.getServices()
      .then((data) => { if (active) setServices((Array.isArray(data?.services) ? data.services : []).filter((service) => service?.isActive !== false)); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  const groups = useMemo(() => {
    const map = new Map();
    for (const service of services || []) {
      const category = getServiceCategory(service);
      if (!map.has(category)) map.set(category, []);
      map.get(category).push(service);
    }
    return [...map];
  }, [services]);
  // Nothing to list: the greeting's New order still leads the way.
  if (failed || (services && !services.length)) return null;
  return <section aria-labelledby="ch-first-title">
    <h2 id="ch-first-title" className="ch-catalog__title">What you can order</h2>
    {!services ? <SkeletonRows rows={3} label="Loading services" /> : <Panel className="ch-catalog">
      {groups.map(([category, items]) => <div key={category} className="ch-catalog__group">
        {groups.length > 1 && <h3 className="ch-catalog__category">{category}</h3>}
        <ul className="ch-catalog__list">{items.map((service) => {
          const hint = getPriceHint(service);
          return <li key={service._id || service.name} className="ch-catalog__item">
            <span className="ch-catalog__name">{service.name}</span>
            {hint && <span className="ch-catalog__price">{hint}</span>}
          </li>;
        })}</ul>
      </div>)}
      <div className="ch-catalog__foot">
        <p>Pick one or several, add a brief, and see the price before you pay.</p>
        <Link to="/dashboard/new-order" className="dashboard-action dashboard-action--secondary">Start an order</Link>
      </div>
    </Panel>}
  </section>;
}

function NeedsYou({ loading, items, onEnterPin }) {
  return <section aria-labelledby="needs-title" className="mb-6">
    <div className="dash-section-header" style={{ marginTop: 0 }}><h2 id="needs-title">Needs you</h2></div>
    {loading ? <SkeletonRows rows={2} label="Checking your orders" />
      : !items.length ? <Panel className="flex items-center gap-3 px-4 py-4 sm:px-5">
        <span className="grid size-8 flex-none place-items-center rounded-full bg-emerald-50 text-emerald-700"><Check size={16} aria-hidden="true" /></span>
        <p className="text-sm text-text-body">You're all set. Payments and deliveries to review will show up here.</p>
      </Panel>
      : <Panel className="divide-y divide-zinc-100">
        {shownNeeds(items).map((item) => {
          if (item.more) return <Link key={item.key} to={item.to} className="flex items-center gap-1 px-4 py-2.5 pl-15 text-sm font-medium text-text-body hover:bg-surface-soft hover:text-text-primary sm:pl-16">{item.more}<ChevronRight size={15} aria-hidden="true" /></Link>;
          const Icon = item.icon;
          const to = `/dashboard/orders/${idOf(item.order)}`;
          return <div key={item.key} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <Link to={to} className="group flex min-w-0 items-start gap-3">
              <span className="mt-0.5 grid size-8 flex-none place-items-center rounded-lg bg-surface-muted text-text-body"><Icon size={16} aria-hidden="true" /></span>
              <span className="min-w-0">
                <span className="block text-sm font-medium text-text-primary group-hover:underline group-hover:underline-offset-4">{item.title}</span>
                <span className="mt-0.5 block text-sm text-text-muted">{item.detail}</span>
              </span>
            </Link>
            <div className="flex flex-none gap-2 pl-11 sm:pl-0">
              {item.kind === "pin" && <button type="button" className="dashboard-action dashboard-action--primary dashboard-action--compact"
                aria-haspopup="dialog" onClick={() => onEnterPin(item.order)}>Enter PIN</button>}
              {item.kind === "pay" && <Link to={to} className="dashboard-action dashboard-action--primary dashboard-action--compact">Pay now</Link>}
              {item.kind === "review" && <Link to={`${to}?tab=deliverables`} className="dashboard-action dashboard-action--primary dashboard-action--compact">Review</Link>}
            </div>
          </div>;
        })}
      </Panel>}
  </section>;
}

// What happens next on an order still in the works, in a few words.
const NEXT_SHORT = {
  pending: "We'll confirm it soon.", processing: "Our team is working on it.", confirmed: "Confirmed. Work starts next.",
  in_progress: "Our team is working on it.", on_hold: "On hold. Check Messages.",
};
const nextStepOf = (order) => (waitingReview(order) ? "Ready for your review."
  : order.paymentMethod === "online" && !isPaid(order) ? "Waiting for your payment."
    : NEXT_SHORT[statusOf(order)] || "In the works.");

const ActiveOrder = ({ order, onEnterPin }) => {
  const status = statusOf(order);
  const paymentStatus = String(order.paymentStatus || "pending").toLowerCase();
  return (
    <RecordLink to={`/dashboard/orders/${idOf(order)}`} title={order.orderNumber}
      className="group flex flex-col gap-3 px-4 py-3 hover:bg-surface-soft sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <div className="min-w-0">
        <p data-record-title className="truncate text-sm font-medium text-text-primary">{nameOf(order)}</p>
        <p className="mt-0.5 text-sm text-text-muted">{refOf(order)} · {nextStepOf(order)}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <ClientOrderStatus status={status} payment={paymentStatus} paymentDone={isPaid(order)} />
        {onEnterPin && <button type="button"
          onClick={(event) => { event.preventDefault(); event.stopPropagation(); onEnterPin(order); }}
          className="dashboard-action dashboard-action--secondary dashboard-action--compact"
          aria-haspopup="dialog" aria-label={`Enter PIN for ${order.orderNumber || "order"}`}>Enter PIN</button>}
        <ChevronRight size={16} aria-hidden="true" className="hidden text-text-subtle transition-transform group-hover:translate-x-0.5 sm:block" />
      </div>
    </RecordLink>
  );
};

export default Dashboard;
